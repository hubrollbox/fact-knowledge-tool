import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useWorkspaceRole } from "@/hooks/useWorkspaceRole";

const modulePrices = [
  ["FKT Obras", "29 €", "69 €"],
  ["FKT Inspeção", "19 €", "39 €"],
  ["FKT Conformidade", "19 €", "49 €"],
  ["FKT Vistoria", "15 €", "35 €"],
  ["FKT Jurídico", "19 €", "49 €"],
  ["FKT Veterinária", "19 €", "49 €"],
  ["FKT Frotas", "19 € + viaturas", "49 € + viaturas"],
];

export default function Subscricoes() {
  const { isOwner } = useWorkspaceRole();

  if (!isOwner) {
    return <Card><CardHeader><CardTitle>Acesso reservado ao proprietário</CardTitle><CardDescription>A consulta das condições comerciais da organização está reservada ao proprietário do workspace.</CardDescription></CardHeader></Card>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Módulos e condições comerciais</h1>
        <p className="text-sm text-muted-foreground">O FKT Core é gratuito. Não existe subscrição paga da plataforma sem contratação de módulos.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>FKT Core</CardTitle>
          <CardDescription>Base transversal gratuita, sem subscrição autónoma nem cobrança adicional quando são contratados módulos.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-semibold">0 €</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preços mensais por módulo</CardTitle>
          <CardDescription>Valores sem IVA. Solo para profissionais individuais; Pro para equipas e organizações; Enterprise sob proposta.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-sm">
              <thead><tr className="border-b"><th className="py-3 pr-4 font-medium">Módulo</th><th className="py-3 px-2 font-medium">Solo</th><th className="py-3 px-2 font-medium">Pro</th><th className="py-3 pl-2 font-medium">Enterprise</th></tr></thead>
              <tbody>{modulePrices.map(([name, solo, pro]) => <tr key={name} className="border-b last:border-0"><th scope="row" className="py-3 pr-4 font-medium">{name}</th><td className="px-2 py-3">{solo}</td><td className="px-2 py-3">{pro}</td><td className="py-3 pl-2">Sob proposta</td></tr>)}</tbody>
            </table>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">FKT Frotas: acresce uma componente por viatura, ainda por definir. O valor base não constitui o preço final completo.</p>
          <p className="text-xs leading-5 text-muted-foreground">O pagamento anual tem 10% de desconto. Os descontos por acumulação são 5% para 2 módulos, 10% para 3 a 4 e 15% para 5 ou mais. O desconto anual não acumula com o desconto por módulos; aplica-se apenas o mais vantajoso.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contratação e activação</CardTitle>
          <CardDescription>O checkout e a cobrança automática ainda não estão disponíveis.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">Para solicitar a contratação de módulos ou uma proposta Enterprise, contacte a equipa FKT. A activação de módulos continua sujeita ao processo administrativo em vigor. O FKT Campo e o FKT Escritório estão incluídos, sem cobrança separada.</p>
          <Button asChild><Link to="/contacto">Contactar a equipa FKT <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
        </CardContent>
      </Card>
    </div>
  );
}
