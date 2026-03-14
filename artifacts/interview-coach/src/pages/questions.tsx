import { Layout } from "@/components/layout";
import { Link, useLocation } from "wouter";
import { useGetInterviewQuestions } from "@workspace/api-client-react";
import type { GetInterviewQuestionsSchoolType } from "@workspace/api-client-react/src/generated/api.schemas";
import { ChevronLeft, MessageSquare, Play, Sparkles } from "lucide-react";
import { motion } from "framer-motion";

export default function Questions() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const type = searchParams.get("type") as GetInterviewQuestionsSchoolType;
  const sessionId = searchParams.get("sessionId");

  const { data, isLoading, error } = useGetInterviewQuestions(
    { schoolType: type },
    { query: { enabled: !!type } }
  );

  if (!type || !sessionId) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
          <h2 className="text-2xl font-bold mb-4">잘못된 접근입니다</h2>
          <Link href="/" className="text-primary hover:underline">홈으로 돌아가기</Link>
        </div>
      </Layout>
    );
  }

  // Group questions by category
  const groupedQuestions = data?.questions.reduce((acc, q) => {
    if (!acc[q.category]) acc[q.category] = [];
    acc[q.category].push(q);
    return acc;
  }, {} as Record<string, typeof data.questions>) || {};

  return (
    <Layout>
      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <Link 
          href="/" 
          className="inline-flex items-center text-muted-foreground hover:text-foreground mb-8 transition-colors"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          학교 선택으로 돌아가기
        </Link>

        <div className="mb-10">
          <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4 flex items-center gap-3">
            <span className="text-primary">{type}</span> 면접 질문
          </h1>
          <p className="text-lg text-muted-foreground">
            원하는 질문을 선택하여 실전처럼 연습해보세요.
          </p>
        </div>

        {isLoading && (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        )}

        {error && (
          <div className="bg-destructive/10 text-destructive p-6 rounded-2xl border border-destructive/20 text-center">
            <p className="font-semibold">질문을 불러오는데 실패했습니다.</p>
          </div>
        )}

        {data && (
          <div className="space-y-12">
            {Object.entries(groupedQuestions).map(([category, questions], idx) => (
              <motion.div 
                key={category}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
              >
                <div className="flex items-center gap-2 mb-6 border-b border-border pb-2">
                  <MessageSquare className="w-5 h-5 text-secondary" />
                  <h2 className="text-xl font-bold text-foreground">{category}</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {questions.map((q) => (
                    <Link
                      key={q.id}
                      href={`/practice?type=${type}&sessionId=${sessionId}&questionId=${q.id}`}
                      className="group block p-6 rounded-2xl bg-card border border-border/60 shadow-sm hover:shadow-md hover:border-primary/30 transition-all"
                    >
                      <h3 className="font-semibold text-foreground text-lg mb-3 leading-snug group-hover:text-primary transition-colors">
                        {q.question}
                      </h3>
                      <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 p-3 rounded-xl">
                        <Sparkles className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                        <p className="line-clamp-2">{q.tips}</p>
                      </div>
                      <div className="mt-4 flex justify-end">
                        <span className="inline-flex items-center text-sm font-medium text-primary bg-primary/10 px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity translate-y-1 group-hover:translate-y-0">
                          <Play className="w-4 h-4 mr-1" />
                          연습 시작
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
