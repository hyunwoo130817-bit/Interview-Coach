import { Layout } from "@/components/layout";
import { Link, useLocation } from "wouter";
import { BookOpen, Atom, Lightbulb, ChevronRight, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { useCreateInterviewSession } from "@workspace/api-client-react";
import type { CreateSessionRequestSchoolType } from "@workspace/api-client-react/src/generated/api.schemas";
import { useState } from "react";

const SCHOOL_TYPES = [
  {
    id: "과학고" as CreateSessionRequestSchoolType,
    title: "과학고",
    description: "수학, 과학 심화 역량과 창의적 문제 해결력을 평가하는 면접 대비",
    icon: Atom,
    color: "bg-blue-500/10 text-blue-600 border-blue-200",
    hoverColor: "hover:border-blue-500 hover:shadow-blue-500/20"
  },
  {
    id: "영재고" as CreateSessionRequestSchoolType,
    title: "영재고",
    description: "고도의 융합적 사고력과 영재성을 검증하는 심층 면접 대비",
    icon: Lightbulb,
    color: "bg-amber-500/10 text-amber-600 border-amber-200",
    hoverColor: "hover:border-amber-500 hover:shadow-amber-500/20"
  },
  {
    id: "자사고" as CreateSessionRequestSchoolType,
    title: "자사고",
    description: "자기주도학습 과정과 인성, 학업 역량을 종합적으로 평가",
    icon: BookOpen,
    color: "bg-emerald-500/10 text-emerald-600 border-emerald-200",
    hoverColor: "hover:border-emerald-500 hover:shadow-emerald-500/20"
  }
];

export default function Home() {
  const [, setLocation] = useLocation();
  const createSession = useCreateInterviewSession();
  const [startingId, setStartingId] = useState<string | null>(null);

  const handleSelectSchool = async (type: CreateSessionRequestSchoolType) => {
    try {
      setStartingId(type);
      const session = await createSession.mutateAsync({ data: { schoolType: type } });
      setLocation(`/questions?type=${type}&sessionId=${session.id}`);
    } catch (error) {
      console.error("Failed to create session", error);
      alert("세션을 시작하는데 실패했습니다. 다시 시도해주세요.");
      setStartingId(null);
    }
  };

  return (
    <Layout>
      <div className="relative w-full overflow-hidden bg-background">
        {/* Abstract Background */}
        <div className="absolute inset-0 z-0">
          <img 
            src={`${import.meta.env.BASE_URL}images/hero-bg.png`}
            alt="Hero Background" 
            className="w-full h-full object-cover opacity-15 mix-blend-multiply"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/10 via-background/80 to-background" />
        </div>

        <div className="relative z-10 container mx-auto px-4 pt-20 pb-24 max-w-5xl">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="text-center max-w-3xl mx-auto mb-16"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary font-medium text-sm mb-6 border border-primary/20">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
              AI 기반 맞춤형 면접 피드백
            </div>
            <h1 className="text-4xl md:text-6xl font-display font-extrabold text-foreground leading-tight mb-6">
              실전처럼 연습하고 <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">
                완벽하게 대비하세요
              </span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground leading-relaxed">
              목표하는 학교 유형을 선택하세요. AI가 당신의 답변 내용, 논리력, 
              그리고 전달력을 종합적으로 분석하여 구체적인 개선 방향을 제시합니다.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {SCHOOL_TYPES.map((school, index) => (
              <motion.button
                key={school.id}
                onClick={() => handleSelectSchool(school.id)}
                disabled={startingId !== null}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 + index * 0.1 }}
                className={`
                  group text-left p-8 rounded-3xl bg-card border-2 transition-all duration-300
                  hover:-translate-y-1 shadow-lg shadow-black/5 disabled:opacity-70 disabled:cursor-not-allowed
                  ${startingId === school.id ? school.hoverColor : "border-border/50 hover:border-primary/30"}
                `}
              >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 border ${school.color}`}>
                  {startingId === school.id ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : (
                    <school.icon className="w-7 h-7" />
                  )}
                </div>
                <h3 className="text-2xl font-display font-bold text-foreground mb-3 group-hover:text-primary transition-colors">
                  {school.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed mb-8 h-20">
                  {school.description}
                </p>
                <div className="flex items-center text-sm font-semibold text-primary group-hover:gap-2 transition-all">
                  <span>시작하기</span>
                  <ChevronRight className="w-4 h-4 ml-1" />
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
