import { Layout } from "@/components/layout";
import { Link, useLocation } from "wouter";
import { useGetInterviewSession } from "@workspace/api-client-react";
import { ChevronLeft, Calendar, User, LayoutList, MessageCircle } from "lucide-react";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { ScoreRing } from "@/components/score-ring";
import { formatScore } from "@/lib/utils";

export default function SessionDetail({ params }: { params: { id: string } }) {
  const sessionId = parseInt(params.id, 10);
  const { data, isLoading, error } = useGetInterviewSession(sessionId);

  if (isLoading) {
    return <Layout><div className="flex justify-center p-20"><div className="animate-spin w-10 h-10 border-4 border-primary border-t-transparent rounded-full" /></div></Layout>;
  }

  if (error || !data) {
    return <Layout><div className="p-20 text-center">세션 정보를 불러오지 못했습니다.</div></Layout>;
  }

  const { session, evaluations } = data;

  return (
    <Layout>
      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <Link 
          href="/history" 
          className="inline-flex items-center text-muted-foreground hover:text-foreground mb-8 transition-colors"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          목록으로 돌아가기
        </Link>

        <div className="bg-card rounded-3xl border border-border p-8 mb-10 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-bold mb-3">
              {session.schoolType} 대비 면접
            </div>
            <h1 className="text-3xl font-display font-bold text-foreground">세션 상세 리포트</h1>
            <p className="text-muted-foreground mt-2 flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              {format(new Date(session.createdAt), 'PPP p', { locale: ko })}
            </p>
          </div>
          <div className="flex gap-4">
            <div className="text-center px-6 py-4 bg-muted/50 rounded-2xl">
              <div className="text-sm text-muted-foreground font-medium mb-1">연습한 질문</div>
              <div className="text-2xl font-bold text-foreground">{evaluations.length}개</div>
            </div>
          </div>
        </div>

        {evaluations.length === 0 ? (
          <div className="text-center py-20 bg-muted/30 rounded-2xl border border-border border-dashed">
            <MessageCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <p className="text-lg text-muted-foreground">이 세션에는 평가된 기록이 없습니다.</p>
          </div>
        ) : (
          <div className="space-y-12">
            {evaluations.map((evalData, index) => (
              <div key={evalData.id} className="relative">
                {/* Connector line for multiple items */}
                {index !== evaluations.length - 1 && (
                  <div className="absolute left-8 top-24 bottom-[-3rem] w-px bg-border z-0 hidden md:block"></div>
                )}
                
                <div className="flex gap-6 relative z-10">
                  <div className="hidden md:flex w-16 h-16 rounded-full bg-primary/10 items-center justify-center text-primary font-bold text-xl border-4 border-background shrink-0">
                    {index + 1}
                  </div>
                  
                  <div className="flex-1 bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
                    <div className="p-6 md:p-8 border-b border-border bg-muted/10">
                      <h3 className="text-xl font-bold text-foreground leading-snug">{evalData.question}</h3>
                    </div>
                    
                    <div className="p-6 md:p-8">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
                        <div className="flex flex-col items-center">
                          <ScoreRing score={formatScore(evalData.overallScore)} label="종합" size="sm" colorClass="text-primary" />
                        </div>
                        <div className="flex flex-col items-center">
                          <ScoreRing score={formatScore(evalData.contentScore)} label="내용" size="sm" colorClass="text-emerald-500" />
                        </div>
                        <div className="flex flex-col items-center">
                          <ScoreRing score={formatScore(evalData.logicScore)} label="논리" size="sm" colorClass="text-blue-500" />
                        </div>
                        <div className="flex flex-col items-center">
                          <ScoreRing score={formatScore(evalData.deliveryScore)} label="전달" size="sm" colorClass="text-amber-500" />
                        </div>
                      </div>

                      <div className="space-y-6">
                        <div>
                          <h4 className="text-sm font-semibold text-muted-foreground mb-2">나의 답변</h4>
                          <p className="text-sm text-foreground bg-muted/40 p-4 rounded-xl leading-relaxed">
                            {evalData.answer}
                          </p>
                        </div>
                        
                        <div>
                          <h4 className="text-sm font-semibold text-primary mb-2">피드백</h4>
                          <p className="text-sm text-foreground leading-relaxed">
                            {evalData.feedback}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-100 dark:border-emerald-900/50">
                            <h5 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-2">강점</h5>
                            <ul className="text-sm text-emerald-900 dark:text-emerald-300 space-y-1">
                              {evalData.strengths.map((s, i) => <li key={i}>• {s}</li>)}
                            </ul>
                          </div>
                          <div className="bg-amber-50/50 dark:bg-amber-950/20 p-4 rounded-xl border border-amber-100 dark:border-amber-900/50">
                            <h5 className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-2">개선점</h5>
                            <ul className="text-sm text-amber-900 dark:text-amber-300 space-y-1">
                              {evalData.improvements.map((s, i) => <li key={i}>• {s}</li>)}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
