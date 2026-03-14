import { Layout } from "@/components/layout";
import { Link, useLocation } from "wouter";
import { useGetInterviewQuestions, useGenerateFollowupQuestions } from "@workspace/api-client-react";
import type { GetInterviewQuestionsSchoolType, EvaluationResult, FollowupQuestion } from "@workspace/api-client-react/src/generated/api.schemas";
import { useEffect, useRef, useState } from "react";
import { useProcessInterview } from "@/hooks/use-interview-flow";
import { AlertCircle, Camera, CheckCircle2, ChevronLeft, ChevronRight, Lightbulb, Loader2, MessageSquarePlus, Mic, Sparkles, Square, Video } from "lucide-react";
import { ScoreRing } from "@/components/score-ring";
import { cn, formatScore } from "@/lib/utils";

export default function Practice() {
  const [, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const type = searchParams.get("type") as GetInterviewQuestionsSchoolType;
  const sessionId = searchParams.get("sessionId");
  const questionId = searchParams.get("questionId");
  // Follow-up question params (encoded in URL)
  const fqText = searchParams.get("fq") ? decodeURIComponent(searchParams.get("fq")!) : null;
  const fqIntent = searchParams.get("fqIntent") ? decodeURIComponent(searchParams.get("fqIntent")!) : null;
  const isFollowup = !!fqText;

  const { data: questionsData } = useGetInterviewQuestions(
    { schoolType: type },
    { query: { enabled: !!type && !isFollowup } }
  );

  const baseQuestion = questionsData?.questions.find(q => q.id === questionId);
  // Active question: either a follow-up question or a regular question from the list
  const activeQuestion = isFollowup
    ? { id: "fq-custom", category: "심화 추가 질문", question: fqText!, tips: fqIntent ?? "면접관이 더 깊이 파고드는 질문입니다." }
    : baseQuestion;

  // Video recording state
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [isReady, setIsReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [camError, setCamError] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval>>();

  const { processVideo, isProcessing, step, error: processError, result, transcript } = useProcessInterview();

  // Follow-up questions state
  const followupMutation = useGenerateFollowupQuestions();
  const [followupQuestions, setFollowupQuestions] = useState<FollowupQuestion[] | null>(null);
  const [isLoadingFollowup, setIsLoadingFollowup] = useState(false);

  // Setup webcam
  useEffect(() => {
    let stream: MediaStream | null = null;

    async function setupCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setIsReady(true);
        }
      } catch (err) {
        console.error("Error accessing media devices.", err);
        setCamError("카메라와 마이크 접근 권한이 필요합니다.");
      }
    }

    if (!result) {
      setupCamera();
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [result]);

  // Auto-generate follow-up questions after evaluation
  useEffect(() => {
    if (result && transcript && activeQuestion && !followupQuestions && !isLoadingFollowup) {
      setIsLoadingFollowup(true);
      followupMutation.mutateAsync({
        data: {
          schoolType: type,
          originalQuestion: activeQuestion.question,
          answer: transcript,
        },
      }).then(res => {
        setFollowupQuestions(res.followupQuestions);
      }).catch(err => {
        console.error("Failed to generate followup:", err);
      }).finally(() => {
        setIsLoadingFollowup(false);
      });
    }
  }, [result]);

  // Timer logic
  useEffect(() => {
    if (isRecording) {
      timerRef.current = setInterval(() => setRecordingTime(t => t + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isRecording]);

  const startRecording = () => {
    setRecordedBlob(null);
    chunksRef.current = [];
    setRecordingTime(0);

    const stream = videoRef.current?.srcObject as MediaStream;
    if (!stream) return;

    const options = { mimeType: "video/webm" };
    try {
      const recorder = new MediaRecorder(stream, options);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        setRecordedBlob(blob);
        if (videoRef.current) {
          videoRef.current.srcObject = null;
          videoRef.current.src = URL.createObjectURL(blob);
          videoRef.current.controls = true;
        }
      };

      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch (err) {
      console.error("MediaRecorder error", err);
      setCamError("녹화를 시작할 수 없습니다. 브라우저가 지원하지 않을 수 있습니다.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleSubmit = async () => {
    if (!recordedBlob || !activeQuestion || !sessionId) return;

    try {
      await processVideo(recordedBlob, {
        schoolType: type,
        question: activeQuestion.question,
        sessionId: parseInt(sessionId, 10),
        questionId: activeQuestion.id,
      });
    } catch {
      // Error handled by hook
    }
  };

  const goToFollowup = (fq: FollowupQuestion) => {
    const params = new URLSearchParams({
      type,
      sessionId: sessionId!,
      fq: encodeURIComponent(fq.question),
      fqIntent: encodeURIComponent(fq.intent),
    });
    setLocation(`/practice?${params.toString()}`);
    // Force reload to reset state
    window.location.href = `/practice?${params.toString()}`;
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  if (!type || !sessionId || (!questionId && !fqText)) {
    return <Layout><div className="p-8 text-center">잘못된 접근입니다.</div></Layout>;
  }

  // ================= RESULTS VIEW =================
  if (result) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12 max-w-5xl animate-in fade-in slide-in-from-bottom-8 duration-700">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-display font-bold text-foreground">면접 평가 결과</h1>
              {isFollowup && (
                <span className="inline-flex items-center gap-1 mt-2 px-3 py-1 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-semibold">
                  <MessageSquarePlus className="w-3 h-3" /> 심화 추가 질문 답변
                </span>
              )}
            </div>
            <div className="flex gap-3">
              <Link
                href={`/questions?type=${type}&sessionId=${sessionId}`}
                className="px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted font-medium transition-colors text-sm"
              >
                질문 목록
              </Link>
              <Link href="/history" className="px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted font-medium transition-colors text-sm">
                기록 보기
              </Link>
            </div>
          </div>

          {/* Question & Transcript */}
          <div className="bg-card rounded-3xl border border-border shadow-sm p-6 md:p-8 mb-8">
            <div className="mb-6 pb-6 border-b border-border">
              <span className="inline-block px-2 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-semibold mb-2">
                {activeQuestion?.category}
              </span>
              <h2 className="text-lg font-semibold text-foreground">{activeQuestion?.question}</h2>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground mb-2 flex items-center gap-2">
                <Mic className="w-4 h-4" /> 나의 답변 (음성 인식)
              </h2>
              <p className="text-foreground leading-relaxed bg-muted/30 p-4 rounded-xl">{transcript}</p>
            </div>
          </div>

          {/* Scores */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-card rounded-3xl border border-border p-6 flex flex-col items-center justify-center">
              <ScoreRing score={formatScore(result.overallScore)} label="종합 점수" size="lg" colorClass="text-primary" />
            </div>
            <div className="bg-card rounded-3xl border border-border p-6 flex flex-col items-center justify-center">
              <ScoreRing score={formatScore(result.contentScore)} label="답변 내용" size="md" colorClass="text-emerald-500" />
            </div>
            <div className="bg-card rounded-3xl border border-border p-6 flex flex-col items-center justify-center">
              <ScoreRing score={formatScore(result.logicScore)} label="논리력" size="md" colorClass="text-blue-500" />
            </div>
            <div className="bg-card rounded-3xl border border-border p-6 flex flex-col items-center justify-center">
              <ScoreRing score={formatScore(result.deliveryScore)} label="전달력" size="md" colorClass="text-amber-500" />
            </div>
          </div>

          {/* Feedback & Improved Answer */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-10">
            <div className="md:col-span-2 space-y-6">
              <div className="bg-card rounded-3xl border border-border p-6 md:p-8 shadow-sm">
                <h3 className="text-xl font-display font-bold mb-4 flex items-center gap-2">
                  <Sparkles className="w-6 h-6 text-primary" />
                  종합 피드백
                </h3>
                <p className="text-foreground leading-relaxed whitespace-pre-wrap">{result.feedback}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-emerald-50/50 dark:bg-emerald-950/20 rounded-3xl border border-emerald-100 dark:border-emerald-900/50 p-6">
                  <h3 className="font-semibold text-emerald-800 dark:text-emerald-400 mb-4 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" /> 강점
                  </h3>
                  <ul className="space-y-3">
                    {result.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-emerald-900 dark:text-emerald-300">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        <span className="leading-relaxed">{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-amber-50/50 dark:bg-amber-950/20 rounded-3xl border border-amber-100 dark:border-amber-900/50 p-6">
                  <h3 className="font-semibold text-amber-800 dark:text-amber-400 mb-4 flex items-center gap-2">
                    <AlertCircle className="w-5 h-5" /> 개선점
                  </h3>
                  <ul className="space-y-3">
                    {result.improvements.map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-amber-900 dark:text-amber-300">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                        <span className="leading-relaxed">{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="md:col-span-1">
              <div className="bg-primary/5 rounded-3xl border border-primary/20 p-6 sticky top-24">
                <h3 className="text-lg font-bold text-primary mb-4 flex items-center gap-2">
                  <Lightbulb className="w-5 h-5" />
                  모범 답변 예시
                </h3>
                <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">{result.improvedAnswer}</p>
              </div>
            </div>
          </div>

          {/* ===== FOLLOW-UP QUESTIONS SECTION ===== */}
          <div className="border-t border-border pt-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <MessageSquarePlus className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground">심화 추가 질문</h2>
                <p className="text-sm text-muted-foreground">AI 면접관이 당신의 답변을 바탕으로 더 깊이 묻습니다</p>
              </div>
            </div>

            {isLoadingFollowup ? (
              <div className="flex items-center gap-3 py-10 justify-center text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>추가 질문을 생성하고 있습니다...</span>
              </div>
            ) : followupQuestions ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {followupQuestions.map((fq, idx) => (
                  <div
                    key={fq.id}
                    className="group bg-card rounded-2xl border border-border p-5 shadow-sm hover:shadow-md hover:border-purple-300 dark:hover:border-purple-700 transition-all flex flex-col gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <p className="text-sm font-medium text-foreground leading-relaxed">{fq.question}</p>
                    </div>
                    <p className="text-xs text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">
                      💡 {fq.intent}
                    </p>
                    <button
                      onClick={() => goToFollowup(fq)}
                      className="mt-auto w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors group-hover:shadow-md"
                    >
                      <Mic className="w-4 h-4" />
                      이 질문에 답변하기
                      <ChevronRight className="w-4 h-4 ml-auto" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-sm">
                추가 질문을 불러오지 못했습니다.
              </div>
            )}
          </div>
        </div>
      </Layout>
    );
  }

  // ================= RECORDING VIEW =================
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Link
          href={`/questions?type=${type}&sessionId=${sessionId}`}
          className="inline-flex items-center text-muted-foreground hover:text-foreground mb-6 transition-colors"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          질문 목록으로 돌아가기
        </Link>

        {activeQuestion ? (
          <div className={cn(
            "rounded-2xl border p-6 shadow-sm mb-8",
            isFollowup
              ? "bg-purple-50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800"
              : "bg-card border-border"
          )}>
            <span className={cn(
              "inline-block px-3 py-1 rounded-full text-xs font-semibold mb-3",
              isFollowup
                ? "bg-purple-200 dark:bg-purple-900 text-purple-800 dark:text-purple-200"
                : "bg-primary/10 text-primary"
            )}>
              {activeQuestion.category}
            </span>
            <h2 className="text-2xl font-bold text-foreground leading-snug mb-3">
              {activeQuestion.question}
            </h2>
            {activeQuestion.tips && (
              <p className="text-sm text-muted-foreground flex items-start gap-1.5">
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                {activeQuestion.tips}
              </p>
            )}
          </div>
        ) : (
          <div className="h-32 bg-muted animate-pulse rounded-2xl mb-8" />
        )}

        <div className="relative rounded-3xl overflow-hidden bg-black aspect-video shadow-2xl border border-border/50">
          {camError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center bg-zinc-900">
              <Camera className="w-12 h-12 mb-4 opacity-50" />
              <p className="text-lg font-medium">{camError}</p>
              <p className="text-sm opacity-70 mt-2">브라우저 설정에서 권한을 허용해주세요.</p>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted={!recordedBlob}
              className={cn("w-full h-full object-cover", !recordedBlob && "scale-x-[-1]")}
            />
          )}

          {!recordedBlob && isReady && !isProcessing && (
            <div className="absolute top-4 right-4 flex items-center gap-2 bg-black/50 backdrop-blur-sm text-white px-3 py-1.5 rounded-full text-sm font-medium">
              {isRecording ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  {formatTime(recordingTime)}
                </>
              ) : (
                <>
                  <Video className="w-4 h-4" />
                  준비 완료
                </>
              )}
            </div>
          )}

          {isProcessing && (
            <div className="absolute inset-0 bg-background/80 backdrop-blur-md flex flex-col items-center justify-center z-20">
              <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
              <h3 className="text-xl font-bold text-foreground mb-2">
                {step === "transcribing" ? "음성을 텍스트로 변환 중입니다..." : "AI가 답변을 평가하고 있습니다..."}
              </h3>
              <p className="text-muted-foreground text-sm max-w-sm text-center">
                이 작업은 답변 길이에 따라 수십 초 정도 소요될 수 있습니다. 창을 닫지 마세요.
              </p>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-col items-center">
          {processError && (
            <div className="w-full bg-destructive/10 text-destructive p-4 rounded-xl text-center mb-6 text-sm font-medium border border-destructive/20">
              {processError}
            </div>
          )}

          {!recordedBlob ? (
            <button
              onClick={isRecording ? stopRecording : startRecording}
              disabled={!isReady || !!camError || isProcessing}
              className={cn(
                "w-20 h-20 rounded-full flex items-center justify-center shadow-xl transition-all duration-300 border-4",
                isRecording
                  ? "bg-red-500 border-red-200 hover:bg-red-600 scale-95"
                  : "bg-primary border-primary/20 hover:bg-primary/90 hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
              )}
            >
              {isRecording ? (
                <Square className="w-8 h-8 text-white fill-white" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-white" />
              )}
            </button>
          ) : (
            <div className="flex gap-4">
              <button
                onClick={() => {
                  setRecordedBlob(null);
                  if (videoRef.current) {
                    videoRef.current.controls = false;
                    navigator.mediaDevices
                      .getUserMedia({ video: true, audio: true })
                      .then(stream => {
                        if (videoRef.current) videoRef.current.srcObject = stream;
                      });
                  }
                }}
                disabled={isProcessing}
                className="px-6 py-3 rounded-xl border border-border bg-card font-medium hover:bg-muted transition-colors disabled:opacity-50"
              >
                다시 녹화하기
              </button>
              <button
                onClick={handleSubmit}
                disabled={isProcessing}
                className="px-8 py-3 rounded-xl bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/25 hover:shadow-xl hover:bg-primary/90 hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:transform-none flex items-center gap-2"
              >
                {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                평가 받기
              </button>
            </div>
          )}

          <p className="mt-4 text-sm text-muted-foreground">
            {!recordedBlob
              ? isRecording
                ? "버튼을 눌러 녹화를 종료하세요"
                : "버튼을 눌러 답변 녹화를 시작하세요"
              : "영상을 확인하고 제출하여 피드백을 받아보세요"}
          </p>
        </div>
      </div>
    </Layout>
  );
}
