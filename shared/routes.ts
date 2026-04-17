import { z } from 'zod';
import { insertUserSchema, insertVesselSchema, insertSeaTimeSchema, users, vessels, seaTimeEntries, documents, careerMilestones, mcaCertProgress, crewRoles, certificates, VESSEL_POSITIONS, type InsertUser } from './schema';

export type { InsertUser };

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    register: {
      method: 'POST' as const,
      path: '/api/register',
      input: insertUserSchema,
      responses: {
        201: z.custom<typeof users.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    login: {
      method: 'POST' as const,
      path: '/api/login',
      input: z.object({
        username: z.string(),
        password: z.string(),
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.validation,
      },
    },
    logout: {
      method: 'POST' as const,
      path: '/api/logout',
      responses: {
        200: z.void(),
      },
    },
    me: {
      method: 'GET' as const,
      path: '/api/user',
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: z.void(),
      },
    },
  },
  users: {
    updateTier: {
      method: 'PATCH' as const,
      path: '/api/users/tier',
      input: z.object({ tier: z.enum(['Starter', 'Pro']) }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
      },
    },
    leaderboard: {
      method: 'GET' as const,
      path: '/api/leaderboard',
      responses: {
        200: z.object({
          leaderboard: z.array(z.custom<typeof users.$inferSelect>()),
          myRank: z.number().nullable(),
        }),
      },
    },
    nearby: {
      method: 'GET' as const,
      path: '/api/nearby-friends',
      responses: {
        200: z.array(z.custom<typeof users.$inferSelect & { distance: number }>()),
      },
    },
  },
  seaTime: {
    list: {
      method: 'GET' as const,
      path: '/api/sea-time',
      responses: {
        200: z.array(z.custom<typeof seaTimeEntries.$inferSelect & { vessel: typeof vessels.$inferSelect }>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/sea-time',
      input: insertSeaTimeSchema,
      responses: {
        201: z.custom<typeof seaTimeEntries.$inferSelect>(),
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/sea-time/:id',
      input: z.object({
        seaDayType: z.string().optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        days: z.number().optional(),
        notes: z.string().optional(),
        position: z.enum(VESSEL_POSITIONS).optional(),
      }),
      responses: {
        200: z.custom<typeof seaTimeEntries.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/sea-time/:id',
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
  },
  vessels: {
    search: {
      method: 'GET' as const,
      path: '/api/vessels/search',
      input: z.object({ query: z.string() }),
      responses: {
        200: z.array(z.custom<typeof vessels.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/vessels',
      input: insertVesselSchema,
      responses: {
        201: z.custom<typeof vessels.$inferSelect>(),
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/vessels/:id',
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/vessels/:id',
      input: z.object({
        name: z.string().optional(),
        flag: z.string().optional(),
        vesselType: z.string().optional(),
        vesselLength: z.number().nullable().optional(),
      }),
      responses: {
        200: z.custom<typeof vessels.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    export: {
      method: 'GET' as const,
      path: '/api/vessels/:id/export',
      responses: {
        200: z.string(),
      },
    },
  },
  career: {
    milestones: {
      method: 'GET' as const,
      path: '/api/career/milestones',
      responses: {
        200: z.array(z.custom<typeof careerMilestones.$inferSelect>()),
      },
    },
  },
  mca: {
    progress: {
      method: 'GET' as const,
      path: '/api/mca/progress',
      responses: {
        200: z.array(z.any()),
      },
    },
    recalculate: {
      method: 'POST' as const,
      path: '/api/mca/recalculate-progress',
      responses: {
        200: z.array(z.any()),
      },
    },
    rules: {
      method: 'GET' as const,
      path: '/api/mca/rules',
      responses: {
        200: z.array(z.any()),
      },
    },
    courses: {
      method: 'GET' as const,
      path: '/api/mca/courses',
      responses: {
        200: z.array(z.any()),
      },
    },
    toggleCourse: {
      method: 'POST' as const,
      path: '/api/mca/courses/toggle',
      input: z.object({
        courseName: z.string(),
        certificationType: z.string(),
        completed: z.boolean(),
      }),
      responses: {
        200: z.any(),
      },
    },
  },
  certificates: {
    list: {
      method: 'GET' as const,
      path: '/api/certificates',
      responses: {
        200: z.array(z.custom<typeof certificates.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/certificates',
      input: z.object({
        name: z.string(),
        certificateType: z.string(),
        issueDate: z.string().optional(),
        expiryDate: z.string().optional(),
        fileUrl: z.string().optional(),
      }),
      responses: {
        201: z.custom<typeof certificates.$inferSelect>(),
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/certificates/:id',
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
  },
  documents: {
    list: {
      method: 'GET' as const,
      path: '/api/documents',
      responses: {
        200: z.array(z.custom<typeof documents.$inferSelect>()),
      },
    },
    upload: {
      method: 'POST' as const,
      path: '/api/documents',
      input: z.object({
        type: z.enum(['discharge_book', 'passport']),
        name: z.string(),
        url: z.string(),
      }),
      responses: {
        201: z.custom<typeof documents.$inferSelect>(),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
