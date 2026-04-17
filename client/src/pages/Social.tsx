import { useAuth } from "@/hooks/use-auth";
import { FeatureGate } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2, Users, Trophy, UserPlus, Search, Lock, Zap,
  Ship, Medal, Check, X, Clock, Anchor, Send, Trash2, MessageSquare,
  ImagePlus, ChevronDown, Star, BookOpen,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import { User } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

type LeaderboardScope = "global" | "friends";
type SeaTimeFilter = "all" | "ais_validated" | "manual_only";
type FeedTab = "feed" | "study" | "crew";
type PostType = "post" | "achievement" | "career_update" | "cert_earned" | "study_milestone";

type SearchUser = {
  id: number;
  username: string;
  fullName: string | null;
  rank: string;
  profilePhoto: string | null;
  totalSeaTime: number | null;
  friendStatus: "none" | "pending_sent" | "pending_received" | "friends";
};

type PendingRequest = {
  friendshipId: number;
  user: {
    id: number;
    username: string;
    fullName: string | null;
    rank: string;
    profilePhoto: string | null;
    totalSeaTime: number | null;
  };
};

type VesselInCommon = {
  user: {
    id: number;
    username: string;
    fullName: string | null;
    rank: string;
    profilePhoto: string | null;
    totalSeaTime: number | null;
  };
  sharedVessels: string[];
  friendStatus: "none" | "pending_sent" | "pending_received" | "friends";
};

type FeedItem = {
  id: string;
  type: string;
  user: { id: number; username: string; fullName: string | null; rank: string; profilePhoto: string | null };
  data: Record<string, unknown>;
  createdAt: string;
};

type PostReaction = { emoji: string; count: number; myReaction: boolean };

type SocialPost = {
  id: number;
  text: string;
  imageUrl: string | null;
  postType: PostType;
  createdAt: string;
  userId: number;
  authorName: string | null;
  authorUsername: string;
  authorRank: string | null;
  authorPhoto: string | null;
  authorTargetPosition: string | null;
  reactions: PostReaction[];
};

type LeaderboardResponse = {
  leaderboard: (User & { totalSeaTime: number })[];
  myRank: number | null;
};

const REACTIONS: { emoji: string; label: string }[] = [
  { emoji: "👍", label: "Like" },
  { emoji: "🎉", label: "Congrats" },
  { emoji: "💡", label: "Useful" },
  { emoji: "⚓", label: "Respect" },
];

const FEED_POST_TYPE_OPTIONS: { value: PostType; label: string; icon: string }[] = [
  { value: "post", label: "Update", icon: "💬" },
  { value: "achievement", label: "Achievement", icon: "⭐" },
  { value: "cert_earned", label: "Cert Earned", icon: "🏅" },
  { value: "career_update", label: "Career Move", icon: "📋" },
];

const STUDY_POST_TYPE_OPTIONS: { value: PostType; label: string; icon: string }[] = [
  { value: "study_milestone", label: "Study Milestone", icon: "📚" },
  { value: "post", label: "General Update", icon: "💬" },
];

const FEED_QUICK_PROMPTS: { label: string; text: string; postType: PostType }[] = [
  { label: "Joined a vessel", text: "Just joined a new vessel — excited to start!", postType: "career_update" },
  { label: "New contract", text: "Starting a new contract this week — ", postType: "career_update" },
  { label: "Passed a cert", text: "Just earned my ", postType: "cert_earned" },
  { label: "Sea time milestone", text: "Hit a major sea time milestone — ", postType: "achievement" },
];

const STUDY_QUICK_PROMPTS: { label: string; text: string; postType: PostType }[] = [
  { label: "Completed a topic", text: "Just completed a study topic — keeping the momentum going!", postType: "study_milestone" },
  { label: "Study streak", text: "Keeping the streak alive — day ", postType: "study_milestone" },
  { label: "Mock exam passed", text: "Just passed a mock exam — ", postType: "study_milestone" },
  { label: "Finished a module", text: "Finished another module — ", postType: "study_milestone" },
];

const POST_TYPE_BADGE: Record<PostType, { label: string; color: string }> = {
  post: { label: "", color: "" },
  achievement: { label: "Achievement", color: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  career_update: { label: "Career Move", color: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  cert_earned: { label: "Cert Earned", color: "bg-purple-500/15 text-purple-600 dark:text-purple-400" },
  study_milestone: { label: "Study Milestone", color: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400" },
};

function getAvatarInitials(u: { username: string; fullName: string | null }) {
  if (u.fullName) return u.fullName.slice(0, 2).toUpperCase();
  return u.username.slice(0, 2).toUpperCase();
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1)
    return <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm bg-yellow-400 text-yellow-900">#1</div>;
  if (rank === 2)
    return <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm bg-slate-300 text-slate-700">#2</div>;
  if (rank === 3)
    return <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm bg-amber-600 text-amber-100">#3</div>;
  return (
    <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm bg-muted text-muted-foreground">
      {rank}
    </div>
  );
}

function feedEventText(item: FeedItem): string {
  const name = item.user.fullName || item.user.username;
  switch (item.type) {
    case "sea_time":
    case "sea_time_logged":
      return `${name} logged ${item.data.days ?? "?"} days${item.data.vesselName ? ` on ${item.data.vesselName}` : ""}`;
    case "certificate_uploaded":
      return `${name} uploaded ${item.data.certName ?? "a certificate"}`;
    case "milestone":
    case "milestone_reached":
      return `${name} reached ${item.data.milestoneName ?? "a milestone"} 🎉`;
    case "friend_added":
      return `${name} connected with a crew member`;
    case "study_module_completed":
      return `${name} completed ${item.data.module ?? "a study module"}${item.data.xp ? ` (+${item.data.xp}XP)` : ""}`;
    default:
      return `${name} had some activity`;
  }
}

function feedEventIcon(type: string) {
  switch (type) {
    case "sea_time":
    case "sea_time_logged":
      return <Anchor className="h-3.5 w-3.5 text-blue-500" />;
    case "certificate_uploaded":
      return <Medal className="h-3.5 w-3.5 text-purple-500" />;
    case "milestone":
    case "milestone_reached":
      return <Trophy className="h-3.5 w-3.5 text-yellow-500" />;
    case "friend_added":
      return <UserPlus className="h-3.5 w-3.5 text-green-500" />;
    case "study_module_completed":
      return <Zap className="h-3.5 w-3.5 text-cyan-500" />;
    default:
      return <Zap className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}

function ConnectButton({
  friendStatus,
  userId,
  friendshipId,
  onStatusChange,
}: {
  friendStatus: "none" | "pending_sent" | "pending_received" | "friends";
  userId: number;
  friendshipId?: number;
  onStatusChange?: () => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const sendRequest = useMutation({
    mutationFn: async () => {
      const r = await fetch("/api/friends/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: userId }),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/users/search"] });
      qc.invalidateQueries({ queryKey: ["/api/social/vessels-in-common"] });
      toast({ title: "Connection request sent" });
      onStatusChange?.();
    },
    onError: () => toast({ title: "Could not send request", variant: "destructive" }),
  });

  const cancelRequest = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/friends/request/${userId}`, { method: "DELETE" });
      if (!r.ok) throw new Error(await r.text());
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/users/search"] });
      qc.invalidateQueries({ queryKey: ["/api/social/vessels-in-common"] });
      onStatusChange?.();
    },
  });

  const respond = useMutation({
    mutationFn: async (action: "accept" | "reject") => {
      if (!friendshipId) return;
      const r = await fetch(`/api/friends/${friendshipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!r.ok) throw new Error(await r.text());
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/friends/pending"] });
      qc.invalidateQueries({ queryKey: ["/api/users/search"] });
      qc.invalidateQueries({ queryKey: ["/api/social/vessels-in-common"] });
      qc.invalidateQueries({ queryKey: ["/api/leaderboard"] });
      onStatusChange?.();
    },
  });

  if (friendStatus === "friends") {
    return (
      <Button size="sm" variant="ghost" disabled className="text-green-600 h-7 text-xs">
        <Check className="h-3 w-3 mr-1" /> Connected
      </Button>
    );
  }
  if (friendStatus === "pending_sent") {
    return (
      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => cancelRequest.mutate()} disabled={cancelRequest.isPending}>
        {cancelRequest.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <><Clock className="h-3 w-3 mr-1" /> Requested</>}
      </Button>
    );
  }
  if (friendStatus === "pending_received") {
    return (
      <Button
        size="sm"
        className="h-7 text-xs bg-gradient-to-r from-green-500 to-emerald-500 text-white border-0"
        onClick={() => respond.mutate("accept")}
        disabled={respond.isPending}
      >
        {respond.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <><Check className="h-3 w-3 mr-1" /> Accept</>}
      </Button>
    );
  }
  return (
    <Button
      size="sm"
      className="h-7 text-xs bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0"
      onClick={() => sendRequest.mutate()}
      disabled={sendRequest.isPending}
    >
      {sendRequest.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <><UserPlus className="h-3 w-3 mr-1" /> Connect</>}
    </Button>
  );
}

function PostCard({
  post,
  currentUserId,
  onDelete,
  onReact,
}: {
  post: SocialPost;
  currentUserId: number;
  onDelete: (id: number) => void;
  onReact: (postId: number, emoji: string) => void;
}) {
  const authorDisplay = post.authorName || post.authorUsername;
  const initials = authorDisplay.slice(0, 2).toUpperCase();
  const badge = POST_TYPE_BADGE[post.postType];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex items-start gap-3 p-4 pb-0">
        <Link href={`/profile/${post.userId}`}>
          <Avatar className="h-10 w-10 shrink-0 ring-2 ring-slate-100 dark:ring-slate-800 cursor-pointer hover:opacity-80 transition-opacity">
            {post.authorPhoto && <AvatarImage src={post.authorPhoto} />}
            <AvatarFallback className="text-sm bg-blue-500/10 text-blue-600 font-semibold">{initials}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Link href={`/profile/${post.userId}`} className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                {authorDisplay}
              </Link>
              {post.authorRank && (
                <span className="ml-2 text-xs text-blue-500 font-medium">{post.authorRank}</span>
              )}
              {post.authorTargetPosition && (
                <span className="ml-1 text-xs text-slate-400 dark:text-slate-500">· {post.authorTargetPosition}</span>
              )}
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
                </span>
                {badge.label && (
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${badge.color}`}>
                    {badge.label}
                  </span>
                )}
              </div>
            </div>
            {post.userId === currentUserId && (
              <button
                onClick={() => onDelete(post.id)}
                className="text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 transition-colors shrink-0 mt-0.5"
                title="Delete post"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="px-4 py-3">
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed break-words">{post.text}</p>
        {post.imageUrl && (
          <div className="mt-3 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
            <img
              src={post.imageUrl}
              alt="Post image"
              className="w-full max-h-80 object-cover"
              loading="lazy"
            />
          </div>
        )}
      </div>

      {/* Reactions */}
      <div className="px-4 pb-4 flex flex-wrap gap-1.5">
        {REACTIONS.map(({ emoji, label }) => {
          const r = post.reactions.find(rx => rx.emoji === emoji);
          return (
            <button
              key={emoji}
              onClick={() => onReact(post.id, emoji)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all duration-150 ${
                r?.myReaction
                  ? "bg-blue-500/10 border-blue-400/40 text-blue-600 dark:text-blue-400"
                  : "border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <span>{emoji}</span>
              <span>{label}</span>
              {r && r.count > 0 && (
                <span className={`font-bold ${r.myReaction ? "text-blue-600 dark:text-blue-400" : "text-slate-600 dark:text-slate-400"}`}>
                  {r.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PostComposer({
  user,
  defaultPostType,
  postTypeOptions,
  quickPrompts,
  onPost,
  isPending,
}: {
  user: User;
  defaultPostType: PostType;
  postTypeOptions: { value: PostType; label: string; icon: string }[];
  quickPrompts: { label: string; text: string; postType: PostType }[];
  onPost: (text: string, imageUrl: string | null, postType: PostType) => void;
  isPending: boolean;
}) {
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [postType, setPostType] = useState<PostType>(defaultPostType);
  const [postImage, setPostImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setPostType(defaultPostType); }, [defaultPostType]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPostImage(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = async () => {
    if (!text.trim() || isPending || imageUploading) return;
    let uploadedImageUrl: string | null = null;
    if (postImage) {
      setImageUploading(true);
      try {
        const fd = new FormData();
        fd.append("image", postImage);
        const r = await fetch("/api/social/posts/upload-image", { method: "POST", body: fd });
        if (!r.ok) throw new Error(await r.text());
        const data = await r.json();
        uploadedImageUrl = data.imageUrl;
      } catch {
        toast({ title: "Image upload failed", variant: "destructive" });
        setImageUploading(false);
        return;
      }
      setImageUploading(false);
    }
    onPost(text, uploadedImageUrl, postType);
    setText("");
    setPostImage(null);
    setImagePreview(null);
  };

  const composerHeading =
    postType === "career_update" ? "Share a career move" :
    postType === "cert_earned" ? "Share a certificate earned" :
    postType === "study_milestone" ? "Share a study milestone" :
    postType === "achievement" ? "Share an achievement" :
    "Share an update";

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
      {/* Heading */}
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{composerHeading}</p>

      {/* Post type selector */}
      <div className="flex flex-wrap gap-1.5">
        {postTypeOptions.map(opt => (
          <button
            key={opt.value}
            onClick={() => setPostType(opt.value)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-all duration-150 ${
              postType === opt.value
                ? "bg-blue-500/10 border-blue-400/40 text-blue-600 dark:text-blue-400"
                : "border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <span>{opt.icon}</span>
            <span>{opt.label}</span>
          </button>
        ))}
      </div>

      {/* Quick prompt chips */}
      {!text && (
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map(qp => (
            <button
              key={qp.label}
              onClick={() => { setText(qp.text); setPostType(qp.postType); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-400 dark:hover:border-slate-500 transition-all duration-150"
            >
              + {qp.label}
            </button>
          ))}
        </div>
      )}

      {/* Author row + textarea */}
      <div className="flex gap-3">
        <Avatar className="h-9 w-9 shrink-0 mt-0.5 ring-2 ring-slate-100 dark:ring-slate-800">
          {user.profilePhoto && <AvatarImage src={user.profilePhoto} />}
          <AvatarFallback className="text-xs bg-blue-500/10 text-blue-600 font-semibold">
            {getAvatarInitials(user)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 space-y-2">
          <Textarea
            placeholder={
              postType === "career_update" ? "Share a career update…" :
              postType === "cert_earned" ? "What certificate did you earn?" :
              postType === "study_milestone" ? "Share a study achievement…" :
              "Share something with the crew…"
            }
            value={text}
            onChange={e => setText(e.target.value)}
            maxLength={1000}
            rows={2}
            className="resize-none text-sm border-slate-200 dark:border-slate-700"
          />
          {imagePreview && (
            <div className="relative inline-block rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
              <img src={imagePreview} alt="Preview" className="max-h-40 max-w-full object-cover rounded-xl" />
              <button
                onClick={() => { setPostImage(null); setImagePreview(null); }}
                className="absolute top-1 right-1 bg-black/60 hover:bg-black/80 text-white rounded-full p-0.5 transition-colors"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">{text.length}/1000</span>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="hidden"
                onChange={handleImageSelect}
              />
              <button
                onClick={() => imageInputRef.current?.click()}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors py-1 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Add photo"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Photo</span>
              </button>
            </div>
            <Button
              size="sm"
              disabled={!text.trim() || isPending || imageUploading}
              onClick={handleSubmit}
              className="h-8 text-xs gap-1.5 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 rounded-xl font-semibold"
            >
              {(isPending || imageUploading) ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
              Post
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

const TAB_CONFIG: { key: FeedTab; label: string; icon: React.ReactNode }[] = [
  { key: "feed", label: "Feed", icon: <MessageSquare className="h-3.5 w-3.5" /> },
  { key: "study", label: "Study", icon: <BookOpen className="h-3.5 w-3.5" /> },
  { key: "crew", label: "Crew", icon: <Users className="h-3.5 w-3.5" /> },
];

const TAB_DEFAULT_POST_TYPE: Record<FeedTab, PostType> = {
  feed: "post",
  study: "study_milestone",
  crew: "post",
};

export default function Social() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<FeedTab>("feed");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [leaderboardScope, setLeaderboardScope] = useState<LeaderboardScope>("global");
  const [seaTimeFilter, setSeaTimeFilter] = useState<SeaTimeFilter>("all");
  const [postsPage, setPostsPage] = useState(1);
  const [allPosts, setAllPosts] = useState<SocialPost[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Reset posts list when tab changes
  useEffect(() => {
    setAllPosts([]);
    setPostsPage(1);
  }, [activeTab]);

  const hasSocialAccess = hasFeatureAccessForUser(user, "social");

  const { data: leaderboardData, isLoading: leaderboardLoading } = useQuery<LeaderboardResponse>({
    queryKey: ["/api/leaderboard", leaderboardScope, seaTimeFilter],
    queryFn: async () => {
      const r = await fetch(`/api/leaderboard?scope=${leaderboardScope}&filter=${seaTimeFilter}`);
      if (!r.ok) throw new Error("Failed to load leaderboard");
      return r.json();
    },
    enabled: !!user && hasSocialAccess,
  });

  const { data: friendsLeaderboardData } = useQuery<LeaderboardResponse>({
    queryKey: ["/api/leaderboard", "friends", "all"],
    queryFn: async () => {
      const r = await fetch(`/api/leaderboard?scope=friends&filter=all`);
      if (!r.ok) throw new Error("Failed to load friends");
      return r.json();
    },
    enabled: !!user && hasSocialAccess,
  });

  const { data: activityFeed = [], isLoading: feedLoading } = useQuery<FeedItem[]>({
    queryKey: ["/api/friends/activity"],
    enabled: !!user && hasSocialAccess && activeTab === "feed",
  });

  const PAGE_SIZE = 20;
  const { data: currentPagePosts, isLoading: postsLoading } = useQuery<SocialPost[]>({
    queryKey: ["/api/social/posts", activeTab, postsPage],
    queryFn: async () => {
      const offset = (postsPage - 1) * PAGE_SIZE;
      const r = await fetch(`/api/social/posts?tab=${activeTab}&limit=${PAGE_SIZE}&offset=${offset}`);
      if (!r.ok) throw new Error("Failed to load posts");
      return r.json();
    },
    enabled: !!user && hasSocialAccess && activeTab !== "crew",
    staleTime: 30000,
  });

  useEffect(() => {
    if (!currentPagePosts) return;
    if (postsPage === 1) {
      setAllPosts(currentPagePosts);
    } else {
      setAllPosts(prev => {
        const existingIds = new Set(prev.map(p => p.id));
        const fresh = currentPagePosts.filter(p => !existingIds.has(p.id));
        return [...prev, ...fresh];
      });
    }
  }, [currentPagePosts, postsPage]);

  const submitPost = useMutation({
    mutationFn: async ({ text, imageUrl, postType }: { text: string; imageUrl: string | null; postType: PostType }) => {
      const r = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, imageUrl, postType }),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: () => {
      setAllPosts([]);
      setPostsPage(1);
      qc.invalidateQueries({ queryKey: ["/api/social/posts"] });
      toast({ title: "Posted!" });
    },
    onError: () => toast({ title: "Could not post", variant: "destructive" }),
  });

  const deletePost = useMutation({
    mutationFn: async (postId: number) => {
      const r = await fetch(`/api/social/posts/${postId}`, { method: "DELETE" });
      if (!r.ok) throw new Error(await r.text());
      return postId;
    },
    onSuccess: (postId) => {
      setAllPosts(prev => prev.filter(p => p.id !== postId));
      qc.invalidateQueries({ queryKey: ["/api/social/posts"] });
      toast({ title: "Post deleted" });
    },
    onError: () => toast({ title: "Could not delete post", variant: "destructive" }),
  });

  const toggleReaction = useMutation({
    mutationFn: async ({ postId, emoji }: { postId: number; emoji: string }) => {
      const r = await fetch(`/api/social/posts/${postId}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: (result: { added?: boolean; removed?: boolean; updated?: boolean; emoji?: string }, variables) => {
      const { postId, emoji } = variables;
      setAllPosts(prev => prev.map(p => {
        if (p.id !== postId) return p;
        if (result.removed) {
          return {
            ...p,
            reactions: p.reactions.map(r =>
              r.emoji === emoji ? { ...r, count: Math.max(0, r.count - 1), myReaction: false } : r
            ),
          };
        }
        if (result.updated && result.emoji) {
          const newEmoji = result.emoji;
          let newEmojiFound = false;
          const mapped = p.reactions.map(r => {
            if (r.myReaction && r.emoji !== newEmoji) return { ...r, count: Math.max(0, r.count - 1), myReaction: false };
            if (r.emoji === newEmoji) { newEmojiFound = true; return { ...r, count: r.count + 1, myReaction: true }; }
            return r;
          });
          return { ...p, reactions: newEmojiFound ? mapped : [...mapped, { emoji: newEmoji, count: 1, myReaction: true }] };
        }
        const exists = p.reactions.find(r => r.emoji === emoji);
        return {
          ...p,
          reactions: exists
            ? p.reactions.map(r => r.emoji === emoji ? { ...r, count: r.count + 1, myReaction: true } : r)
            : [...p.reactions, { emoji, count: 1, myReaction: true }],
        };
      }));
      qc.invalidateQueries({ queryKey: ["/api/social/posts"] });
    },
  });

  const { data: searchResults = [], isLoading: searchLoading } = useQuery<SearchUser[]>({
    queryKey: ["/api/users/search", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 2) return [];
      const r = await fetch(`/api/users/search?q=${encodeURIComponent(debouncedQuery)}`);
      if (!r.ok) throw new Error("Search failed");
      return r.json();
    },
    enabled: !!user && hasSocialAccess && debouncedQuery.length >= 2,
  });

  const { data: pendingRequests = [] } = useQuery<PendingRequest[]>({
    queryKey: ["/api/friends/pending"],
    enabled: !!user && hasSocialAccess,
    refetchInterval: 30000,
  });

  const { data: vesselsInCommon = [] } = useQuery<VesselInCommon[]>({
    queryKey: ["/api/social/vessels-in-common"],
    enabled: !!user && hasSocialAccess,
  });

  const respondToRequest = useMutation({
    mutationFn: async ({ friendshipId, action }: { friendshipId: number; action: "accept" | "reject" }) => {
      const r = await fetch(`/api/friends/${friendshipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!r.ok) throw new Error(await r.text());
    },
    onSuccess: (_, { action }) => {
      qc.invalidateQueries({ queryKey: ["/api/friends/pending"] });
      qc.invalidateQueries({ queryKey: ["/api/leaderboard"] });
      qc.invalidateQueries({ queryKey: ["/api/friends/activity"] });
      toast({ title: action === "accept" ? "Connection accepted!" : "Request declined" });
    },
  });

  if (!user) {
    return (
      <div className="space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative overflow-hidden rounded-2xl text-white"
          style={{ background: "linear-gradient(135deg, #0c1b3a 0%, #132756 45%, #182f6b 100%)" }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_0%,rgba(99,179,255,0.20)_0%,transparent_60%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_88%_100%,rgba(56,132,255,0.14)_0%,transparent_55%)]" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          <div className="relative p-8 sm:p-10">
            <div className="flex items-center gap-3.5 mb-3">
              <div className="h-12 w-12 rounded-xl bg-white/10 backdrop-blur-sm ring-1 ring-white/20 flex items-center justify-center shrink-0">
                <Users className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight tracking-tight">Crew Network</h1>
                <p className="text-sm text-white/65 mt-0.5">The professional network for yacht crew</p>
              </div>
            </div>
            <p className="text-white/50 text-sm mt-4 max-w-md">
              Connect with crew, share progress, and build your maritime career profile.
            </p>
          </div>
        </motion.div>
        <div className="max-w-md mx-auto">
          <div className="overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="p-6 flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                <Lock className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Sign in to join the crew network</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Connect with crew, share milestones, and track careers together.
                </p>
              </div>
              <Link href="/pricing">
                <Button className="shrink-0 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-semibold border-0 shadow-md shadow-blue-500/20 px-5">
                  View Plans
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!hasSocialAccess) return <FeatureGate feature="social" />;

  const leaderboard = leaderboardData?.leaderboard ?? [];
  const myRank = leaderboardData?.myRank ?? null;
  const topRows = leaderboard.slice(0, 5);
  const myLeaderboardEntry = leaderboard.find(u => u.id === user.id);
  const userInTop5 = topRows.some(u => u.id === user.id);
  const friendsCount = (friendsLeaderboardData?.leaderboard ?? []).filter(u => u.id !== user.id).length;

  return (
    <div className="space-y-5">

      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative overflow-hidden rounded-2xl text-white"
        style={{ background: "linear-gradient(135deg, #0c1b3a 0%, #132756 45%, #182f6b 100%)" }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_0%,rgba(99,179,255,0.20)_0%,transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_88%_100%,rgba(56,132,255,0.14)_0%,transparent_55%)]" />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

        <div className="relative p-6 sm:p-8">
          <div className="flex items-start gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-11 w-11 rounded-xl bg-white/10 backdrop-blur-sm ring-1 ring-white/20 flex items-center justify-center shrink-0">
                  <Users className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-white leading-tight tracking-tight">Crew Network</h1>
                  <p className="text-xs text-white/60 mt-0.5">Connect with crew, share progress, and build your maritime career profile.</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Anchor className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="text-sm font-bold text-white">{user.totalSeaTime ?? 0}</span>
                  <span className="text-xs text-white/55">sea days</span>
                </div>
                {myRank ? (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 ring-1 ring-white/15">
                    <Trophy className="h-3.5 w-3.5 text-yellow-300" />
                    <span className="text-sm font-bold text-white">#{myRank}</span>
                    <span className="text-xs text-white/55">ranked</span>
                  </div>
                ) : null}
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Users className="h-3.5 w-3.5 text-green-300" />
                  <span className="text-sm font-bold text-white">{friendsCount}</span>
                  <span className="text-xs text-white/55">connections</span>
                </div>
              </div>
            </div>
            <Avatar className="h-14 w-14 shrink-0 ring-2 ring-white/25 shadow-lg">
              {user.profilePhoto && <AvatarImage src={user.profilePhoto} alt={user.username} />}
              <AvatarFallback className="bg-white/15 text-white font-bold text-lg">
                {getAvatarInitials(user)}
              </AvatarFallback>
            </Avatar>
          </div>

          <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2.5">
              <p className="font-semibold text-white text-sm">{user.fullName || user.username}</p>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 ring-1 ring-white/20 text-white/90">
                {user.rank}
              </span>
            </div>
            {pendingRequests.length > 0 && (
              <button
                onClick={() => setActiveTab("crew")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/30 hover:bg-amber-400/30 transition-all duration-150"
              >
                <Users className="h-3.5 w-3.5" />
                {pendingRequests.length} pending {pendingRequests.length === 1 ? "request" : "requests"}
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Two-column layout: left sidebar + right feed */}
      <div className="flex gap-3 items-start">

        {/* Left sidebar: category navigation */}
        <div className="w-14 sm:w-48 shrink-0">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden sticky top-4">
            <div className="px-1.5 py-1.5 space-y-0.5">
              {TAB_CONFIG.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`w-full flex items-center gap-2.5 px-2 sm:px-3 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    activeTab === tab.key
                      ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400"
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-700 dark:hover:text-slate-300"
                  }`}
                >
                  <span className={`shrink-0 ${activeTab === tab.key ? "text-blue-500" : ""}`}>{tab.icon}</span>
                  <span className="hidden sm:block leading-tight flex-1 text-left">{tab.label}</span>
                  {tab.key === "crew" && pendingRequests.length > 0 && (
                    <span className="hidden sm:flex ml-auto h-4 min-w-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold items-center justify-center">
                      {pendingRequests.length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right content area */}
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >

      {/* Feed / Career / Study tabs: composer + posts */}
      {activeTab !== "crew" && (
        <div className="space-y-4">
          {/* Composer */}
          <PostComposer
            user={user}
            defaultPostType={TAB_DEFAULT_POST_TYPE[activeTab]}
            postTypeOptions={activeTab === "study" ? STUDY_POST_TYPE_OPTIONS : FEED_POST_TYPE_OPTIONS}
            quickPrompts={activeTab === "study" ? STUDY_QUICK_PROMPTS : FEED_QUICK_PROMPTS}
            onPost={(text, imageUrl, postType) => submitPost.mutate({ text, imageUrl, postType })}
            isPending={submitPost.isPending}
          />

          {/* Tab label */}
          {activeTab === "feed" && (
            <div className="flex items-center gap-2 px-1">
              <MessageSquare className="h-4 w-4 text-blue-500" />
              <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Recent Activity</h2>
            </div>
          )}
          {activeTab === "study" && (
            <div className="flex items-center gap-2 px-1">
              <BookOpen className="h-4 w-4 text-cyan-500" />
              <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Study Milestones</h2>
            </div>
          )}

          {/* Posts + activity feed */}
          {(postsLoading || (activeTab === "feed" && feedLoading)) ? (
            <div className="space-y-3">
              {[0, 1, 2].map(i => (
                <div key={i} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 animate-pulse">
                  <div className="flex gap-3">
                    <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/3" />
                      <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded w-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (() => {
            type UnifiedItem =
              | { kind: "post"; key: string; ts: number; post: SocialPost }
              | { kind: "activity"; key: string; ts: number; item: FeedItem };

            const combined: UnifiedItem[] = [
              ...allPosts.map(p => ({ kind: "post" as const, key: `post-${p.id}`, ts: new Date(p.createdAt).getTime(), post: p })),
              ...(activeTab === "feed" ? activityFeed.map(a => ({ kind: "activity" as const, key: `act-${a.id}`, ts: new Date(a.createdAt).getTime(), item: a })) : []),
            ].sort((a, b) => b.ts - a.ts);

            if (combined.length === 0) {
              const emptyConfig = activeTab === "study"
                ? { icon: <BookOpen className="h-6 w-6 text-slate-400" />, title: "No study posts yet", body: "Post your study wins here — streaks, completed topics, mock exam results, and OOW milestone progress." }
                : { icon: <MessageSquare className="h-6 w-6 text-slate-400" />, title: "Nothing in your feed yet", body: "Post a milestone, certificate, or update. When crew you're connected with share activity, it will appear here." };
              return (
                <div className="text-center py-12">
                  <div className="h-14 w-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
                    {emptyConfig.icon}
                  </div>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{emptyConfig.title}</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs mx-auto">{emptyConfig.body}</p>
                </div>
              );
            }

            return (
              <div className="space-y-3">
                <AnimatePresence>
                  {combined.map((entry, i) => {
                    if (entry.kind === "post") {
                      return (
                        <motion.div
                          key={entry.key}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ delay: Math.min(i * 0.02, 0.2) }}
                        >
                          <PostCard
                            post={entry.post}
                            currentUserId={user.id}
                            onDelete={(id) => deletePost.mutate(id)}
                            onReact={(postId, emoji) => toggleReaction.mutate({ postId, emoji })}
                          />
                        </motion.div>
                      );
                    }
                    const feedItem = entry.item;
                    return (
                      <motion.div
                        key={entry.key}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: Math.min(i * 0.02, 0.2) }}
                        className="flex items-start gap-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-3.5 border border-slate-200/60 dark:border-slate-700/60"
                      >
                        <div className="relative shrink-0">
                          <Avatar className="h-9 w-9">
                            {feedItem.user.profilePhoto && <AvatarImage src={feedItem.user.profilePhoto} />}
                            <AvatarFallback className="text-xs bg-blue-500/10 text-blue-600 font-semibold">
                              {getAvatarInitials(feedItem.user)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="absolute -bottom-1 -right-1 bg-white dark:bg-slate-900 rounded-full p-px shadow-sm">
                            {feedEventIcon(feedItem.type)}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm leading-snug text-slate-700 dark:text-slate-300">{feedEventText(feedItem)}</p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                            {formatDistanceToNow(new Date(feedItem.createdAt), { addSuffix: true })}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                {(currentPagePosts?.length ?? 0) >= PAGE_SIZE && (
                  <div className="flex justify-center pt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPostsPage(p => p + 1)}
                      className="h-8 text-xs gap-1 rounded-xl"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                      Load more
                    </Button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Crew Tab */}
      {activeTab === "crew" && (
        <div className="space-y-4">

          {/* Pending Requests */}
          {pendingRequests.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-amber-500/30 bg-amber-500/5">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-bold">
                    <Users className="h-4 w-4 text-amber-500" />
                    Connection Requests
                    <Badge className="bg-amber-500 text-white text-xs ml-auto">{pendingRequests.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {pendingRequests.map(req => (
                      <div key={req.friendshipId} className="flex items-center gap-3">
                        <Link href={`/profile/${req.user.id}`} className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                          <Avatar className="h-9 w-9 shrink-0">
                            {req.user.profilePhoto && <AvatarImage src={req.user.profilePhoto} />}
                            <AvatarFallback className="text-xs bg-blue-500/10 text-blue-600 font-semibold">
                              {getAvatarInitials(req.user)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate hover:text-blue-600 dark:hover:text-blue-400 transition-colors">{req.user.fullName || req.user.username}</p>
                            <p className="text-xs text-muted-foreground truncate">{req.user.rank} · {req.user.totalSeaTime ?? 0}d</p>
                          </div>
                        </Link>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-green-600 hover:bg-green-500/10"
                            onClick={() => respondToRequest.mutate({ friendshipId: req.friendshipId, action: "accept" })}
                            disabled={respondToRequest.isPending}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-red-500 hover:bg-red-500/10"
                            onClick={() => respondToRequest.mutate({ friendshipId: req.friendshipId, action: "reject" })}
                            disabled={respondToRequest.isPending}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Crew Search */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-bold">
                  <UserPlus className="h-4 w-4 text-blue-500" />
                  Find Crew
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Find crew you know and start building your professional maritime network.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, rank, or someone you've sailed with…"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <AnimatePresence>
                    {searchLoading && debouncedQuery.length >= 2 && (
                      <div className="flex justify-center py-3">
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      </div>
                    )}
                    {!searchLoading && debouncedQuery.length >= 2 && searchResults.length === 0 && (
                      <p className="text-sm text-center text-muted-foreground py-3">No crew found</p>
                    )}
                    {searchResults.map((u, i) => (
                      <motion.div
                        key={u.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex items-center gap-3 p-2 rounded-xl bg-muted/40"
                      >
                        <Link href={`/profile/${u.id}`} className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                          <Avatar className="h-9 w-9 shrink-0">
                            {u.profilePhoto && <AvatarImage src={u.profilePhoto} />}
                            <AvatarFallback className="text-xs bg-blue-500/10 text-blue-600 font-semibold">
                              {getAvatarInitials(u)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate hover:text-blue-600 dark:hover:text-blue-400 transition-colors">{u.fullName || u.username}</p>
                            <p className="text-xs text-muted-foreground truncate">{u.rank} · {u.totalSeaTime ?? 0}d</p>
                          </div>
                        </Link>
                        <ConnectButton
                          friendStatus={u.friendStatus}
                          userId={u.id}
                          onStatusChange={() => {
                            qc.invalidateQueries({ queryKey: ["/api/users/search", debouncedQuery] });
                          }}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  {!debouncedQuery && (
                    <p className="text-xs text-center text-muted-foreground pt-1">Search by name to find crew</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Vessels in Common */}
          {vesselsInCommon.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-bold">
                    <Ship className="h-4 w-4 text-blue-500" />
                    Crew From Your Vessels
                  </CardTitle>
                  <CardDescription>Others who served on vessels you know</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {vesselsInCommon.map(vic => (
                      <div key={vic.user.id} className="flex items-center gap-3">
                        <Link href={`/profile/${vic.user.id}`} className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                          <Avatar className="h-9 w-9 shrink-0">
                            {vic.user.profilePhoto && <AvatarImage src={vic.user.profilePhoto} />}
                            <AvatarFallback className="text-xs bg-blue-500/10 text-blue-600 font-semibold">
                              {getAvatarInitials(vic.user)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate hover:text-blue-600 dark:hover:text-blue-400 transition-colors">{vic.user.fullName || vic.user.username}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {vic.sharedVessels.slice(0, 2).join(", ")}
                            </p>
                          </div>
                        </Link>
                        <ConnectButton
                          friendStatus={vic.friendStatus}
                          userId={vic.user.id}
                          onStatusChange={() => {
                            qc.invalidateQueries({ queryKey: ["/api/social/vessels-in-common"] });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Leaderboard */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <Card className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-bold">
                  <Trophy className="h-4 w-4 text-yellow-500" />
                  Sea Days Leaderboard
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  See how your recorded sea time compares with other crew members.
                </CardDescription>
                <div className="flex gap-1.5 pt-1 flex-wrap">
                  {(["global", "friends"] as LeaderboardScope[]).map(scope => (
                    <Button
                      key={scope}
                      size="sm"
                      variant={leaderboardScope === scope ? "default" : "outline"}
                      onClick={() => setLeaderboardScope(scope)}
                      className={`h-6 text-xs px-2 ${leaderboardScope === scope
                        ? "bg-gradient-to-r from-blue-500 to-cyan-500 text-white border-0 hover:from-blue-600 hover:to-cyan-600"
                        : ""}`}
                    >
                      {scope === "global" ? "Global" : "Friends"}
                    </Button>
                  ))}
                  {(["all", "ais_validated", "manual_only"] as SeaTimeFilter[]).map(f => (
                    <Badge
                      key={f}
                      variant={seaTimeFilter === f ? "default" : "outline"}
                      className={`cursor-pointer text-xs h-6 ${seaTimeFilter === f
                        ? "bg-gradient-to-r from-blue-500 to-cyan-500 text-white border-0"
                        : "hover:bg-muted"}`}
                      onClick={() => setSeaTimeFilter(f)}
                    >
                      {f === "all" ? "All" : f === "ais_validated" ? "AIS" : "Manual"}
                    </Badge>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {leaderboardLoading ? (
                  <div className="space-y-2 animate-pulse">
                    {[0, 1, 2, 3, 4].map(i => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-muted shrink-0" />
                        <div className="w-8 h-8 rounded-full bg-muted shrink-0" />
                        <div className="flex-1 h-3 bg-muted rounded" />
                        <div className="w-10 h-3 bg-muted rounded" />
                      </div>
                    ))}
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground">
                    <Trophy className="h-8 w-8 mx-auto mb-2 opacity-25" />
                    <p className="text-xs">
                      {leaderboardScope === "friends" ? "Connect with crew to see a friends leaderboard" : "No sea time recorded yet"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {topRows.map((u, i) => (
                      <div
                        key={u.id}
                        className={`flex items-center gap-2 p-1.5 rounded-lg transition-colors ${
                          u.id === user.id ? "bg-blue-500/10 border border-blue-500/20" : "bg-muted/40 hover:bg-muted/70"
                        }`}
                      >
                        <RankBadge rank={i + 1} />
                        {u.id !== user.id ? (
                          <Link href={`/profile/${u.id}`} className="flex items-center gap-2 flex-1 min-w-0">
                            <Avatar className="h-7 w-7 shrink-0">
                              {u.profilePhoto && <AvatarImage src={u.profilePhoto} alt={u.username} />}
                              <AvatarFallback className="bg-blue-500/10 text-blue-600 text-xs font-semibold">
                                {getAvatarInitials(u)}
                              </AvatarFallback>
                            </Avatar>
                            <p className="font-medium text-xs truncate hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                              {u.fullName || u.username}
                            </p>
                          </Link>
                        ) : (
                          <>
                            <Avatar className="h-7 w-7 shrink-0">
                              {u.profilePhoto && <AvatarImage src={u.profilePhoto} alt={u.username} />}
                              <AvatarFallback className="bg-blue-500/10 text-blue-600 text-xs font-semibold">
                                {getAvatarInitials(u)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-xs truncate">
                                {u.fullName || u.username}
                                <span className="ml-1 text-blue-500 font-normal">(you)</span>
                              </p>
                            </div>
                          </>
                        )}
                        <p className="font-bold text-xs text-primary shrink-0">{u.totalSeaTime ?? 0}d</p>
                      </div>
                    ))}
                    {!userInTop5 && myRank && myLeaderboardEntry && (
                      <>
                        <div className="flex items-center gap-1.5 py-0.5">
                          <Separator className="flex-1" />
                          <span className="text-xs text-muted-foreground">···</span>
                          <Separator className="flex-1" />
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
                          <RankBadge rank={myRank} />
                          <Avatar className="h-7 w-7 shrink-0">
                            {user.profilePhoto && <AvatarImage src={user.profilePhoto} />}
                            <AvatarFallback className="bg-blue-500/10 text-blue-600 text-xs font-semibold">
                              {getAvatarInitials(user)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-xs truncate">
                              {user.fullName || user.username}
                              <span className="ml-1 text-blue-500 font-normal">(you)</span>
                            </p>
                          </div>
                          <p className="font-bold text-xs text-primary shrink-0">{myLeaderboardEntry.totalSeaTime ?? 0}d</p>
                        </div>
                      </>
                    )}
                    {leaderboard.length > 0 && (myRank === null || (myLeaderboardEntry && (myLeaderboardEntry.totalSeaTime ?? 0) < 60)) && (
                      <p className="text-xs text-center text-muted-foreground pt-2 border-t border-slate-200 dark:border-slate-800 mt-1">
                        Log more sea time to climb the rankings.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>



          {/* Upgrade nudge */}
          {user.subscriptionTier === "Starter" && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <div
                className="relative overflow-hidden rounded-2xl text-white p-5 text-center"
                style={{ background: "linear-gradient(135deg, #0c1b3a 0%, #132756 45%, #182f6b 100%)" }}
              >
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(99,179,255,0.18)_0%,transparent_65%)]" />
                <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                <div className="relative">
                  <div className="h-10 w-10 rounded-xl bg-white/10 ring-1 ring-white/20 flex items-center justify-center mx-auto mb-3">
                    <Trophy className="h-5 w-5 text-yellow-300" />
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">Grow Your Professional Network</h3>
                  <p className="text-xs text-white/55 mb-4">
                    Connect with more crew and grow your maritime professional network. Upgrade to Pro for unlimited connections.
                  </p>
                  <Link href="/billing">
                    <button
                      className="w-full px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all duration-150 shadow-md hover:opacity-90 active:scale-95"
                      style={{ background: "linear-gradient(135deg, #1a7fe3 0%, #1165c0 100%)" }}
                    >
                      Upgrade to Pro
                    </button>
                  </Link>
                </div>
              </div>
            </motion.div>
          )}

        </div>
      )}

            </motion.div>
          </AnimatePresence>
        </div>

      </div>

    </div>
  );
}
