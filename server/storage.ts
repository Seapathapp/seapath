import { db } from "./db";
import {
  users, vessels, seaTimeEntries, documents, friendships, careerMilestones,
  type User, type InsertUser, type Vessel, type InsertVessel,
  type SeaTimeEntry, type InsertSeaTime, type Document, type Friendship, type CareerMilestone, type SeaTimeWithVessel
} from "@shared/schema";
import { eq, desc, or, and, sql, ilike, ne } from "drizzle-orm";
import { SEA_DAY_TYPE_FLAGS } from "./config/mcaRules";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserTier(id: number, tier: string): Promise<User>;
  getAllUsers(): Promise<User[]>;

  getVessel(id: number): Promise<Vessel | undefined>;
  searchVessels(query: string): Promise<Vessel[]>;
  getRecentVessels(userId: number, limit?: number): Promise<Vessel[]>;
  createVessel(vessel: InsertVessel): Promise<Vessel>;

  getSeaTimeEntries(userId: number): Promise<SeaTimeWithVessel[]>;
  createSeaTimeEntry(entry: InsertSeaTime): Promise<SeaTimeEntry>;
  updateUserTotalSeaTime(userId: number): Promise<void>;

  getFriends(userId: number): Promise<User[]>;
  
  getCareerMilestones(userId: number): Promise<CareerMilestone[]>;

  getDocuments(userId: number): Promise<Document[]>;
  createDocument(doc: Omit<Document, "id" | "uploadedAt">): Promise<Document>;

  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true,
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUserTier(id: number, tier: string): Promise<User> {
    const [user] = await db.update(users)
      .set({ subscriptionTier: tier })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async getVessel(id: number): Promise<Vessel | undefined> {
    const [vessel] = await db.select().from(vessels).where(eq(vessels.id, id));
    return vessel;
  }

  async searchVessels(query: string): Promise<Vessel[]> {
    const pattern = `%${query}%`;
    return await db.select().from(vessels).where(
      or(
        ilike(vessels.name, pattern),
        ilike(vessels.imo, pattern),
        ilike(vessels.mmsi, pattern)
      )
    ).limit(15);
  }

  async getRecentVessels(userId: number, limit: number = 5): Promise<Vessel[]> {
    const recentEntries = await db
      .select({ vesselId: seaTimeEntries.vesselId })
      .from(seaTimeEntries)
      .where(eq(seaTimeEntries.userId, userId))
      .orderBy(desc(seaTimeEntries.id))
      .limit(50);

    const seenIds = new Set<number>();
    const uniqueVesselIds: number[] = [];
    for (const entry of recentEntries) {
      if (!seenIds.has(entry.vesselId)) {
        seenIds.add(entry.vesselId);
        uniqueVesselIds.push(entry.vesselId);
        if (uniqueVesselIds.length >= limit) break;
      }
    }

    if (uniqueVesselIds.length === 0) return [];

    const result = await db.select().from(vessels).where(
      sql`${vessels.id} IN (${sql.join(uniqueVesselIds.map(id => sql`${id}`), sql`, `)})`
    );

    const orderMap = new Map(uniqueVesselIds.map((id, i) => [id, i]));
    return result.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
  }

  async createVessel(vessel: InsertVessel): Promise<Vessel> {
    const [newVessel] = await db.insert(vessels).values(vessel).returning();
    return newVessel;
  }

  async getSeaTimeEntries(userId: number): Promise<SeaTimeWithVessel[]> {
    const entries = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.userId, userId));
    const results: SeaTimeWithVessel[] = [];
    
    for (const entry of entries) {
      const vessel = await this.getVessel(entry.vesselId);
      if (vessel) {
        results.push({ ...entry, vessel });
      } else {
        results.push({
          ...entry,
          vessel: {
            id: entry.vesselId,
            name: "Unknown Vessel",
            imo: null,
            mmsi: null,
            flag: null,
            imageUrl: null,
            grossTonnage: null,
            vesselType: null,
            vesselLength: null,
            aisIngestionStatus: null,
          },
        });
      }
    }
    return results;
  }

  async createSeaTimeEntry(entry: InsertSeaTime): Promise<SeaTimeEntry> {
    const [newEntry] = await db.insert(seaTimeEntries).values({
      ...entry,
      seaDays: entry.seaDays ?? 0,
      standbyDays: entry.standbyDays ?? 0,
      yardDays: entry.yardDays ?? 0,
      dockDays: entry.dockDays ?? 0,
      yachtServiceDays: entry.yachtServiceDays ?? 0,
      watchkeepingDays: entry.watchkeepingDays ?? 0,
    }).returning();
    await this.updateUserTotalSeaTime(entry.userId);
    return newEntry;
  }

  async updateUserTotalSeaTime(userId: number): Promise<void> {
    const entries = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.userId, userId));
    
    const qualifyingTypes = new Set(
      Object.entries(SEA_DAY_TYPE_FLAGS)
        .filter(([, flags]) => flags.countsOnboardService || flags.countsActualSea || flags.countsQualifyingSea)
        .map(([type]) => type)
    );

    let totalQualifying = 0;
    for (const entry of entries) {
      if (entry.seaDayType) {
        if (qualifyingTypes.has(entry.seaDayType)) {
          totalQualifying += entry.days || 0;
        }
      } else {
        totalQualifying += (entry.seaDays || 0) + (entry.yachtServiceDays || 0) + (entry.standbyDays || 0);
      }
    }
    
    await db.update(users).set({ totalSeaTime: totalQualifying }).where(eq(users.id, userId));
  }

  async getFriends(userId: number): Promise<User[]> {
    const accepted = await db.select().from(friendships).where(
      and(
        or(eq(friendships.userId1, userId), eq(friendships.userId2, userId)),
        eq(friendships.status, "accepted")
      )
    );
    if (accepted.length === 0) return [];
    const friendIds = accepted.map(f => f.userId1 === userId ? f.userId2 : f.userId1);
    return db.select().from(users).where(
      sql`${users.id} IN (${sql.join(friendIds.map(id => sql`${id}`), sql`, `)})`
    );
  }

  async getCareerMilestones(userId: number): Promise<CareerMilestone[]> {
    return await db.select().from(careerMilestones).where(eq(careerMilestones.userId, userId));
  }

  async getDocuments(userId: number): Promise<Document[]> {
    return await db.select().from(documents).where(eq(documents.userId, userId));
  }

  async createDocument(doc: Omit<Document, "id" | "uploadedAt">): Promise<Document> {
    const [newDoc] = await db.insert(documents).values(doc).returning();
    return newDoc;
  }
}

export const storage = new DatabaseStorage();
