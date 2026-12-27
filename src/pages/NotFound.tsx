import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Footer } from "@/components/layout/Footer";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Página não encontrada — FKT";
    const existingRobots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previousRobots = existingRobots?.content;
    const robots = existingRobots ?? document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    if (!existingRobots) document.head.appendChild(robots);
    return () => {
      document.title = previousTitle;
      if (existingRobots) existingRobots.content = previousRobots ?? '';
      else robots.remove();
    };
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-6 py-20">
        <div className="mx-auto max-w-lg text-center">
          <p className="mb-3 text-sm font-semibold tracking-widest text-muted-foreground">ERRO 404</p>
          <h1 className="mb-4 text-3xl font-bold tracking-tight">Esta página não foi encontrada.</h1>
          <p className="mb-8 leading-relaxed text-muted-foreground">O endereço pode estar incorrecto ou a página pode ter sido movida.</p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild><Link to="/"><ArrowLeft className="mr-2 h-4 w-4" /> Ir ao início</Link></Button>
            <Button asChild variant="outline"><Link to="/ajuda-suporte"><LifeBuoy className="mr-2 h-4 w-4" /> Ajuda e suporte</Link></Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
