import { Router, type IRouter } from "express";
import multer from "multer";
import { db } from "@workspace/db";
import { interviewSessionsTable, interviewEvaluationsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";
import { toFile } from "openai";
import questionsData from "./questions.js";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

router.get("/interview/questions", (req, res) => {
  const { schoolType } = req.query as { schoolType: string };
  const valid = ["과학고", "영재고", "자사고"];
  if (!schoolType || !valid.includes(schoolType)) {
    res.status(400).json({ error: "Invalid schoolType. Must be one of: 과학고, 영재고, 자사고" });
    return;
  }
  const questions = questionsData[schoolType] ?? [];
  res.json({ schoolType, questions });
});

router.post("/interview/transcribe", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No audio file provided" });
      return;
    }

    const audioFile = await toFile(req.file.buffer, "audio.webm", { type: req.file.mimetype || "audio/webm" });

    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: "gpt-4o-mini-transcribe",
      response_format: "json",
      language: "ko",
    });

    res.json({ text: transcription.text });
  } catch (err) {
    console.error("Transcription error:", err);
    res.status(500).json({ error: "Failed to transcribe audio" });
  }
});

router.post("/interview/evaluate", async (req, res) => {
  try {
    const { schoolType, question, answer, sessionId, questionId } = req.body as {
      schoolType: string;
      question: string;
      answer: string;
      sessionId?: number;
      questionId?: string;
    };

    if (!schoolType || !question || !answer) {
      res.status(400).json({ error: "schoolType, question, and answer are required" });
      return;
    }

    const schoolDescriptions: Record<string, string> = {
      과학고: "과학고등학교 입시 면접 (수학/과학 특기, 탐구 역량 중심)",
      영재고: "과학영재학교 입시 면접 (수학/과학 심화 역량, 창의적 사고 중심)",
      자사고: "자립형 사립고등학교 입시 면접 (전반적 역량, 리더십, 인성 중심)",
    };

    const systemPrompt = `당신은 한국 ${schoolDescriptions[schoolType] ?? schoolType}의 전문 면접관입니다. 
지원자의 답변을 다음 기준으로 평가해주세요:
1. 내용 점수 (0-100): 답변의 깊이, 정확성, 지식 수준
2. 전달력 점수 (0-100): 논리적 구성, 명확성, 표현력
3. 논리성 점수 (0-100): 논리적 흐름, 근거의 적절성

반드시 아래 JSON 형식으로만 응답하세요:
{
  "overallScore": <0-100 숫자>,
  "contentScore": <0-100 숫자>,
  "deliveryScore": <0-100 숫자>,
  "logicScore": <0-100 숫자>,
  "feedback": "<전반적 평가 2-3문장>",
  "strengths": ["<강점1>", "<강점2>", "<강점3>"],
  "improvements": ["<개선점1>", "<개선점2>", "<개선점3>"],
  "improvedAnswer": "<더 나은 답변 예시 (3-5문장)>"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 2048,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `면접 질문: ${question}\n\n지원자 답변: ${answer}`,
        },
      ],
    });

    const content = response.choices[0]?.message?.content ?? "{}";

    let parsed: {
      overallScore: number;
      contentScore: number;
      deliveryScore: number;
      logicScore: number;
      feedback: string;
      strengths: string[];
      improvements: string[];
      improvedAnswer: string;
    };

    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      parsed = {
        overallScore: 70,
        contentScore: 70,
        deliveryScore: 70,
        logicScore: 70,
        feedback: "답변을 분석했습니다.",
        strengths: ["답변 시도"],
        improvements: ["더 구체적인 예시 추가"],
        improvedAnswer: answer,
      };
    }

    if (sessionId) {
      try {
        await db.insert(interviewEvaluationsTable).values({
          sessionId,
          questionId: questionId ?? null,
          question,
          answer,
          overallScore: parsed.overallScore,
          contentScore: parsed.contentScore,
          deliveryScore: parsed.deliveryScore,
          logicScore: parsed.logicScore,
          feedback: parsed.feedback,
          strengths: parsed.strengths,
          improvements: parsed.improvements,
          improvedAnswer: parsed.improvedAnswer,
        });
      } catch (dbErr) {
        console.error("Failed to save evaluation:", dbErr);
      }
    }

    res.json(parsed);
  } catch (err) {
    console.error("Evaluation error:", err);
    res.status(500).json({ error: "Failed to evaluate answer" });
  }
});

router.post("/interview/followup", async (req, res) => {
  try {
    const { schoolType, originalQuestion, answer } = req.body as {
      schoolType: string;
      originalQuestion: string;
      answer: string;
    };

    if (!schoolType || !originalQuestion || !answer) {
      res.status(400).json({ error: "schoolType, originalQuestion, and answer are required" });
      return;
    }

    const systemPrompt = `당신은 한국 ${schoolType} 입시 면접관입니다.
지원자가 답변한 내용을 바탕으로, 더 깊이 있는 이해를 확인하기 위한 심화 추가 질문 3개를 생성해주세요.
- 답변에서 부족하거나 불명확했던 부분을 파고드는 질문
- 답변에서 언급한 내용을 더 구체적으로 묻는 질문
- 답변의 논리적 근거를 확인하는 질문

반드시 아래 JSON 형식으로만 응답하세요:
{
  "followupQuestions": [
    { "id": "fq-1", "question": "<질문 내용>", "intent": "<이 질문을 하는 의도 한 문장>" },
    { "id": "fq-2", "question": "<질문 내용>", "intent": "<이 질문을 하는 의도 한 문장>" },
    { "id": "fq-3", "question": "<질문 내용>", "intent": "<이 질문을 하는 의도 한 문장>" }
  ]
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 1024,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `원래 질문: ${originalQuestion}\n\n지원자 답변: ${answer}`,
        },
      ],
    });

    const content = response.choices[0]?.message?.content ?? "{}";
    let parsed: { followupQuestions: { id: string; question: string; intent: string }[] };

    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      parsed = {
        followupQuestions: [
          { id: "fq-1", question: "조금 더 구체적으로 설명해 주시겠어요?", intent: "구체성 확인" },
          { id: "fq-2", question: "그 과정에서 가장 어려웠던 점은 무엇인가요?", intent: "심층 이해 확인" },
          { id: "fq-3", question: "다시 한다면 어떻게 다르게 하겠나요?", intent: "반성적 사고 확인" },
        ],
      };
    }

    res.json(parsed);
  } catch (err) {
    console.error("Followup error:", err);
    res.status(500).json({ error: "Failed to generate follow-up questions" });
  }
});

router.get("/interview/sessions", async (_req, res) => {
  try {
    const sessions = await db
      .select({
        id: interviewSessionsTable.id,
        schoolType: interviewSessionsTable.schoolType,
        createdAt: interviewSessionsTable.createdAt,
        evaluationCount: sql<number>`count(${interviewEvaluationsTable.id})::int`,
      })
      .from(interviewSessionsTable)
      .leftJoin(interviewEvaluationsTable, eq(interviewSessionsTable.id, interviewEvaluationsTable.sessionId))
      .groupBy(interviewSessionsTable.id)
      .orderBy(desc(interviewSessionsTable.createdAt));

    res.json({ sessions });
  } catch (err) {
    console.error("Get sessions error:", err);
    res.status(500).json({ error: "Failed to get sessions" });
  }
});

router.post("/interview/sessions", async (req, res) => {
  try {
    const { schoolType } = req.body as { schoolType: string };
    const valid = ["과학고", "영재고", "자사고"];
    if (!schoolType || !valid.includes(schoolType)) {
      res.status(400).json({ error: "Invalid schoolType" });
      return;
    }

    const [session] = await db.insert(interviewSessionsTable).values({ schoolType }).returning();
    res.status(201).json({ ...session, evaluationCount: 0 });
  } catch (err) {
    console.error("Create session error:", err);
    res.status(500).json({ error: "Failed to create session" });
  }
});

router.get("/interview/sessions/:sessionId", async (req, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    if (isNaN(sessionId)) {
      res.status(400).json({ error: "Invalid sessionId" });
      return;
    }

    const sessions = await db
      .select({
        id: interviewSessionsTable.id,
        schoolType: interviewSessionsTable.schoolType,
        createdAt: interviewSessionsTable.createdAt,
        evaluationCount: sql<number>`count(${interviewEvaluationsTable.id})::int`,
      })
      .from(interviewSessionsTable)
      .leftJoin(interviewEvaluationsTable, eq(interviewSessionsTable.id, interviewEvaluationsTable.sessionId))
      .where(eq(interviewSessionsTable.id, sessionId))
      .groupBy(interviewSessionsTable.id);

    if (sessions.length === 0) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    const evaluations = await db
      .select()
      .from(interviewEvaluationsTable)
      .where(eq(interviewEvaluationsTable.sessionId, sessionId))
      .orderBy(desc(interviewEvaluationsTable.createdAt));

    res.json({ session: sessions[0], evaluations });
  } catch (err) {
    console.error("Get session error:", err);
    res.status(500).json({ error: "Failed to get session" });
  }
});

export default router;
