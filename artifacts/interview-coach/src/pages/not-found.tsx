import { Layout } from "@/components/layout";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <Layout>
      <div className="min-h-[80vh] flex flex-col items-center justify-center text-center px-4">
        <h1 className="text-9xl font-display font-bold text-primary/20 mb-4">404</h1>
        <h2 className="text-2xl font-bold text-foreground mb-2">페이지를 찾을 수 없습니다</h2>
        <p className="text-muted-foreground mb-8">요청하신 페이지가 사라졌거나 잘못된 경로입니다.</p>
        <Link 
          href="/" 
          className="px-6 py-3 bg-primary text-primary-foreground rounded-xl font-medium shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
        >
          홈으로 돌아가기
        </Link>
      </div>
    </Layout>
  );
}
