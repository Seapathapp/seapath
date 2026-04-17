import { useState, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, ArrowLeft, RotateCcw, Compass, Anchor,
  Radio, ShieldCheck, GraduationCap, CloudSun, Building, TrafficCone,
  ChevronLeft, ChevronRight, Brain, Trophy, Layers, AlertTriangle, Clock,
  CheckCircle2, XCircle,
} from "lucide-react";

const ICON_MAP: Record<string, any> = {
  "traffic-light": TrafficCone,
  "compass": Compass,
  "cloud-sun": CloudSun,
  "life-buoy": ShieldCheck,
  "anchor": Anchor,
  "radio": Radio,
  "building": Building,
  "graduation-cap": GraduationCap,
  "book": BookOpen,
};

const OPTION_LABELS = ["A", "B", "C", "D"];

interface DeckWithProgress {
  id: number;
  name: string;
  description: string;
  category: string;
  icon: string;
  cardCount: number;
  userProgress: {
    known: number;
    learning: number;
    newCards: number;
    total: number;
    dueCount: number;
  } | null;
}

interface CardWithProgress {
  id: number;
  deckId: number;
  question: string;
  answer: string;
  difficulty: string;
  progress: {
    status: string;
    reviewCount: number;
    easeFactor: number;
    intervalDays: number;
    repetitions: number;
    nextReviewAt: string | null;
  } | null;
}

function sortCardsByDue(cards: CardWithProgress[]): CardWithProgress[] {
  const now = Date.now();
  return [...cards].sort((a, b) => {
    const adue = a.progress?.nextReviewAt ? new Date(a.progress.nextReviewAt).getTime() : 0;
    const bdue = b.progress?.nextReviewAt ? new Date(b.progress.nextReviewAt).getTime() : 0;
    const aIsDue = !a.progress || adue <= now;
    const bIsDue = !b.progress || bdue <= now;
    if (aIsDue && !bIsDue) return -1;
    if (!aIsDue && bIsDue) return 1;
    if (!a.progress && b.progress) return -1;
    if (a.progress && !b.progress) return 1;
    return adue - bdue;
  });
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateOptions(
  correctAnswer: string,
  allCards: CardWithProgress[],
  currentCardId: number,
): string[] {
  const otherAnswers = allCards
    .filter(c => c.id !== currentCardId && c.answer !== correctAnswer)
    .map(c => c.answer);
  const unique = [...new Set(otherAnswers)];
  let distractors = shuffleArray(unique).slice(0, 3);
  if (distractors.length === 0) {
    distractors = ["None of the above"];
  }
  return shuffleArray([correctAnswer, ...distractors]);
}

export default function Flashcards() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [studyMode, setStudyMode] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [lastGradeResult, setLastGradeResult] = useState<{ intervalDays: number } | null>(null);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: decks, isLoading: decksLoading } = useQuery<DeckWithProgress[]>({
    queryKey: ["/api/flashcards/decks"],
  });

  const { data: rawCards } = useQuery<CardWithProgress[]>({
    queryKey: ["/api/flashcards/decks", selectedDeckId, "cards"],
    queryFn: async () => {
      const res = await fetch(`/api/flashcards/decks/${selectedDeckId}/cards`);
      if (!res.ok) throw new Error("Failed to fetch cards");
      return res.json();
    },
    enabled: !!selectedDeckId,
  });

  const cards = rawCards ? sortCardsByDue(rawCards) : undefined;

  const { data: stats } = useQuery({
    queryKey: ["/api/flashcards/stats"],
    enabled: !!user,
  });

  const progressMutation = useMutation({
    mutationFn: async ({ cardId, grade }: { cardId: number; grade: number }) => {
      const res = await fetch("/api/flashcards/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId, grade }),
      });
      if (!res.ok) throw new Error("Failed to update progress");
      return res.json();
    },
    onSuccess: (data) => {
      setLastGradeResult({ intervalDays: data.intervalDays });
      queryClient.invalidateQueries({ queryKey: ["/api/flashcards/decks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/flashcards/decks", selectedDeckId, "cards"] });
      queryClient.invalidateQueries({ queryKey: ["/api/flashcards/stats"] });
    },
  });

  const currentCard = cards?.[currentCardIndex];
  const selectedDeck = decks?.find(d => d.id === selectedDeckId);

  const [options, setOptions] = useState<string[]>([]);

  useEffect(() => {
    if (!currentCard || !rawCards) {
      setOptions([]);
      return;
    }
    setOptions(generateOptions(currentCard.answer, rawCards, currentCard.id));
  }, [currentCard?.id, rawCards]);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const resetCardState = useCallback(() => {
    setSelectedOption(null);
    setRevealed(false);
    setLastGradeResult(null);
    clearAdvanceTimer();
  }, [clearAdvanceTimer]);

  const handleNext = useCallback(() => {
    if (!cards) return;
    resetCardState();
    setCurrentCardIndex(i => Math.min(i + 1, cards.length - 1));
  }, [cards, resetCardState]);

  const handlePrev = useCallback(() => {
    resetCardState();
    setCurrentCardIndex(i => Math.max(i - 1, 0));
  }, [resetCardState]);

  const handleSelectOption = useCallback((option: string) => {
    if (revealed || !currentCard || !user) return;
    setSelectedOption(option);
    setRevealed(true);

    const isCorrect = option === currentCard.answer;
    const grade = isCorrect ? 3 : 1;
    progressMutation.mutate({ cardId: currentCard.id, grade });

    if (cards && currentCardIndex < cards.length - 1) {
      advanceTimerRef.current = setTimeout(() => {
        handleNext();
      }, 1200);
    }
  }, [revealed, currentCard, user, cards, currentCardIndex, handleNext]);

  useEffect(() => {
    return () => clearAdvanceTimer();
  }, [clearAdvanceTimer]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!studyMode) return;
      if (e.code === "ArrowRight") { e.preventDefault(); handleNext(); }
      if (e.code === "ArrowLeft") { e.preventDefault(); handlePrev(); }
      if (!revealed && options.length > 0) {
        if (e.code === "Digit1" || e.code === "Numpad1") { e.preventDefault(); if (options[0]) handleSelectOption(options[0]); }
        if (e.code === "Digit2" || e.code === "Numpad2") { e.preventDefault(); if (options[1]) handleSelectOption(options[1]); }
        if (e.code === "Digit3" || e.code === "Numpad3") { e.preventDefault(); if (options[2]) handleSelectOption(options[2]); }
        if (e.code === "Digit4" || e.code === "Numpad4") { e.preventDefault(); if (options[3]) handleSelectOption(options[3]); }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [studyMode, revealed, options, handleSelectOption, handleNext, handlePrev]);

  const enterStudyMode = (deckId: number) => {
    setSelectedDeckId(deckId);
    setCurrentCardIndex(0);
    resetCardState();
    setStudyMode(true);
  };

  const exitStudyMode = () => {
    setStudyMode(false);
    setCurrentCardIndex(0);
    resetCardState();
  };

  if (studyMode && selectedDeck && cards) {
    const knownCount = cards.filter(c => c.progress?.status === "known").length;
    const learningCount = cards.filter(c => c.progress?.status === "learning").length;
    const progressPct = cards.length > 0 ? (knownCount / cards.length) * 100 : 0;
    const now = Date.now();
    const dueCount = cards.filter(c => !c.progress || (c.progress.nextReviewAt && new Date(c.progress.nextReviewAt).getTime() <= now)).length;

    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={exitStudyMode} className="gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            Back to Decks
          </Button>
          <div className="text-sm text-muted-foreground">
            {currentCardIndex + 1} / {cards.length}
          </div>
        </div>

        <div className="text-center mb-2">
          <h2 className="text-xl font-bold">{selectedDeck.name}</h2>
          <p className="text-sm text-muted-foreground">{selectedDeck.description}</p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
            <span>{knownCount} known</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>{learningCount} learning</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-full bg-muted-foreground/30" />
            <span>{cards.length - knownCount - learningCount} new</span>
          </div>
          {dueCount > 0 && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3 text-blue-500" />
              <span className="text-blue-600 font-medium">{dueCount} due</span>
            </div>
          )}
          <div className="flex-1">
            <Progress value={progressPct} className="h-2" />
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentCard?.id}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            <Card className="border-2 border-border">
              <CardContent className="p-6 md:p-8 text-center">
                {currentCard && (
                  <>
                    <div className="flex items-center justify-center gap-2 mb-4">
                      <Badge variant="secondary" className="text-xs">
                        Question
                      </Badge>
                      <Badge variant="outline" className="text-xs capitalize">
                        {currentCard.difficulty}
                      </Badge>
                      {currentCard.progress && (
                        <Badge
                          variant="outline"
                          className={`text-xs ${
                            currentCard.progress.status === "known"
                              ? "border-green-500 text-green-600"
                              : currentCard.progress.status === "learning"
                              ? "border-amber-500 text-amber-600"
                              : ""
                          }`}
                        >
                          {currentCard.progress.status}
                        </Badge>
                      )}
                    </div>
                    <p className="text-base md:text-lg leading-relaxed">
                      {currentCard.question}
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </AnimatePresence>

        {currentCard && (
          <div className="space-y-2">
            {options.map((option, idx) => {
              const isCorrect = option === currentCard.answer;
              const isSelected = option === selectedOption;
              let btnClass = "w-full justify-start text-left gap-3 h-auto py-3 px-4 ";

              if (revealed) {
                if (isCorrect) {
                  btnClass += "bg-green-500/15 border-green-500 text-green-700 dark:text-green-400 hover:bg-green-500/15";
                } else if (isSelected && !isCorrect) {
                  btnClass += "bg-red-500/15 border-red-500 text-red-700 dark:text-red-400 hover:bg-red-500/15";
                } else {
                  btnClass += "opacity-50";
                }
              }

              return (
                <motion.div
                  key={`${currentCard.id}-${idx}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                >
                  <Button
                    variant="outline"
                    className={btnClass}
                    onClick={() => handleSelectOption(option)}
                    disabled={revealed}
                  >
                    <span className="shrink-0 w-7 h-7 rounded-full bg-muted flex items-center justify-center text-sm font-bold">
                      {OPTION_LABELS[idx]}
                    </span>
                    <span className="flex-1 text-sm leading-snug">{option}</span>
                    {revealed && isCorrect && (
                      <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                    )}
                    {revealed && isSelected && !isCorrect && (
                      <XCircle className="h-5 w-5 text-red-500 shrink-0" />
                    )}
                  </Button>
                </motion.div>
              );
            })}
          </div>
        )}

        {revealed && selectedOption && currentCard && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className={`text-center text-sm font-medium ${
              selectedOption === currentCard.answer ? "text-green-600" : "text-red-600"
            }`}
          >
            {selectedOption === currentCard.answer ? "Correct!" : "Incorrect"}
            {lastGradeResult && (
              <span className="text-muted-foreground font-normal ml-2">
                Next review: {lastGradeResult.intervalDays === 1 ? "tomorrow" : `in ${lastGradeResult.intervalDays} days`}
              </span>
            )}
          </motion.div>
        )}

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrev}
            disabled={currentCardIndex === 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          {!revealed && (
            <div className="flex-1 text-center text-xs text-muted-foreground">
              Select an answer
            </div>
          )}

          {revealed && (
            <div className="flex-1 text-center">
              <Button variant="ghost" size="sm" onClick={handleNext} disabled={currentCardIndex === cards.length - 1}>
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleNext}
            disabled={currentCardIndex === (cards?.length || 1) - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <p className="text-xs text-center text-muted-foreground">
          Keyboard: 1-4 = select answer, arrows = navigate
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            OOW Study Cards
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Flashcard decks to help you prepare for your OOW oral exam
          </p>
        </div>
      </div>

      {user && stats != null && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <Card>
              <CardContent className="p-4 text-center">
                <Layers className="h-5 w-5 mx-auto text-primary mb-1" />
                <p className="text-2xl font-bold">{(stats as any).totalCards}</p>
                <p className="text-xs text-muted-foreground">Total Cards</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Brain className="h-5 w-5 mx-auto text-amber-500 mb-1" />
                <p className="text-2xl font-bold">{(stats as any).studied}</p>
                <p className="text-xs text-muted-foreground">Studied</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Trophy className="h-5 w-5 mx-auto text-green-500 mb-1" />
                <p className="text-2xl font-bold">{(stats as any).known}</p>
                <p className="text-xs text-muted-foreground">Mastered</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <RotateCcw className="h-5 w-5 mx-auto text-blue-500 mb-1" />
                <p className="text-2xl font-bold">{(stats as any).reviewCount}</p>
                <p className="text-xs text-muted-foreground">Reviews</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Clock className="h-5 w-5 mx-auto text-orange-500 mb-1" />
                <p className="text-2xl font-bold">{(stats as any).dueCount || 0}</p>
                <p className="text-xs text-muted-foreground">Due Now</p>
              </CardContent>
            </Card>
          </div>

          {(stats as any).weakTopics?.length > 0 && (
            <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
              <CardContent className="p-3 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                <p className="text-sm">
                  <span className="font-medium">Weak topics: </span>
                  {(stats as any).weakTopics.join(", ")}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {decksLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6 h-48" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {decks?.map((deck) => {
            const Icon = ICON_MAP[deck.icon] || BookOpen;
            const prog = deck.userProgress;
            const pct = prog && prog.total > 0 ? (prog.known / prog.total) * 100 : 0;

            return (
              <motion.div
                key={deck.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
              >
                <Card
                  className="cursor-pointer hover:border-primary/40 transition-all"
                  onClick={() => enterStudyMode(deck.id)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex gap-1.5">
                        {prog && prog.dueCount > 0 && (
                          <Badge variant="default" className="text-xs bg-orange-500">
                            {prog.dueCount} due
                          </Badge>
                        )}
                        {prog && prog.newCards > 0 && (
                          <Badge variant="outline" className="text-xs border-blue-400 text-blue-600">
                            {prog.newCards} new
                          </Badge>
                        )}
                        <Badge variant="secondary" className="text-xs">
                          {deck.cardCount} cards
                        </Badge>
                      </div>
                    </div>
                    <CardTitle className="text-base mt-2">{deck.name}</CardTitle>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {deck.description}
                    </p>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-2">
                      <Progress value={pct} className="h-2" />
                      {prog ? (
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="text-green-600">{prog.known} known</span>
                          <span className="text-amber-600">{prog.learning} learning</span>
                          <span>{prog.newCards} new</span>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Sign in to track progress
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
