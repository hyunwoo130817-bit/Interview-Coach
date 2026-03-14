import { pgTable, text, serial, integer, real, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const interviewSessionsTable = pgTable("interview_sessions", {
  id: serial("id").primaryKey(),
  schoolType: text("school_type").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertInterviewSessionSchema = createInsertSchema(interviewSessionsTable).omit({ id: true, createdAt: true });
export type InsertInterviewSession = z.infer<typeof insertInterviewSessionSchema>;
export type InterviewSession = typeof interviewSessionsTable.$inferSelect;

export const interviewEvaluationsTable = pgTable("interview_evaluations", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").references(() => interviewSessionsTable.id),
  questionId: text("question_id"),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  overallScore: real("overall_score").notNull(),
  contentScore: real("content_score").notNull(),
  deliveryScore: real("delivery_score").notNull(),
  logicScore: real("logic_score").notNull(),
  feedback: text("feedback").notNull(),
  strengths: jsonb("strengths").notNull().$type<string[]>(),
  improvements: jsonb("improvements").notNull().$type<string[]>(),
  improvedAnswer: text("improved_answer").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertInterviewEvaluationSchema = createInsertSchema(interviewEvaluationsTable).omit({ id: true, createdAt: true });
export type InsertInterviewEvaluation = z.infer<typeof insertInterviewEvaluationSchema>;
export type InterviewEvaluation = typeof interviewEvaluationsTable.$inferSelect;
