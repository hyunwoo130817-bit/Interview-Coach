import { useState } from "react";
import { useTranscribeAudio, useEvaluateInterview } from "@workspace/api-client-react";
import type { EvaluationResult } from "@workspace/api-client-react/src/generated/api.schemas";

export function useProcessInterview() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<"idle" | "transcribing" | "evaluating" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [transcript, setTranscript] = useState<string>("");

  const transcribeMutation = useTranscribeAudio();
  const evaluateMutation = useEvaluateInterview();

  const processVideo = async (
    videoBlob: Blob, 
    context: { schoolType: string; question: string; sessionId: number; questionId: string }
  ) => {
    setIsProcessing(true);
    setError(null);
    setResult(null);
    setTranscript("");

    try {
      // Step 1: Transcribe Audio (Extract from Video)
      setStep("transcribing");
      const transcribeRes = await transcribeMutation.mutateAsync({
        data: { audio: videoBlob }
      });

      const extractedText = transcribeRes.text;
      setTranscript(extractedText);

      if (!extractedText || extractedText.trim().length === 0) {
        throw new Error("음성을 인식할 수 없습니다. 다시 녹음해주세요.");
      }

      // Step 2: Evaluate Answer
      setStep("evaluating");
      const evaluateRes = await evaluateMutation.mutateAsync({
        data: {
          schoolType: context.schoolType,
          question: context.question,
          answer: extractedText,
          sessionId: context.sessionId,
          questionId: context.questionId
        }
      });

      setResult(evaluateRes);
      setStep("done");
      return evaluateRes;

    } catch (err: any) {
      console.error("Interview processing error:", err);
      setStep("error");
      setError(err.message || "평가 처리 중 오류가 발생했습니다.");
      throw err;
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    processVideo,
    isProcessing,
    step,
    error,
    result,
    transcript
  };
}
