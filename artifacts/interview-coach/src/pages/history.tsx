import { Layout } from "@/components/layout";
import { Link } from "wouter";
import { useGetInterviewSessions } from "@workspace/api-client-react";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { Calendar, ChevronRight, Clock, GraduationCap } from "lucide-react";
import { motion } from "framer-motion";

export default function History() {
  const { data, isLoading } = useGetInterviewSessions();

  return (
    <Layout>
      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="mb-10">
          <h1 className="text-3xl font-display font-bold text-foreground mb-3">학습 기록</h1>
          <p className="text-muted-foreground">
            지금까지 연습한 면접 세션과 평가 결과를 확인하세요.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-muted animate-pulse rounded-2xl"></div>
            ))}
          </div>
        ) : !data?.sessions || data.sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center bg-card rounded-3xl border border-border shadow-sm">
            <img 
              src={`${import.meta.env.BASE_URL}images/empty-history.png`} 
              alt="No history" 
              className="w-48 h-48 opacity-80 mb-6"
            />
            <h3 className="text-xl font-bold text-foreground mb-2">아직 기록이 없습니다</h3>
            <p className="text-muted-foreground mb-8">첫 면접 연습을 시작하고 피드백을 받아보세요.</p>
            <Link 
              href="/"
              className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium shadow-lg hover:bg-primary/90 transition-all"
            >
              면접 연습 시작하기
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {data.sessions.map((session, index) => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link
                  href={`/session/${session.id}`}
                  className="group flex items-center justify-between p-6 rounded-2xl bg-card border border-border/80 hover:border-primary/40 hover:shadow-md transition-all"
                >
                  <div className="flex items-center gap-6">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                      <GraduationCap className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <span className="font-bold text-lg text-foreground">{session.schoolType} 대비</span>
                        <span className="px-2 py-0.5 rounded-md bg-secondary/10 text-secondary text-xs font-semibold">
                          {session.evaluationCount}개 평가
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {format(new Date(session.createdAt), 'PPP', { locale: ko })}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {format(new Date(session.createdAt), 'p', { locale: ko })}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
