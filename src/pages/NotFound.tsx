import { useLocation } from "react-router-dom";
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
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Não foi possível encontrar esta página.</p>
        <a href="/" className="text-primary underline hover:text-primary/90">
          Voltar à página inicial
        </a>
      </div>
    </div>
  );
};

export default NotFound;
