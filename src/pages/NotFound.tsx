import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useNavigationHistory } from "@/hooks/common/useNavigationHistory";
import { motion } from "framer-motion";
import { Home, ArrowLeft, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { filtrarDestinos } from "@/lib/destinos404";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { goBack, canGoBack } = useNavigationHistory();

  // Etapa 182: quem chega por link velho sabe o nome da tela ("clientes",
  // "cotacoes"), nao o endereco. A busca acha a tela pelo nome que a pessoa usa.
  const [termo, setTermo] = useState("");
  const destinos = useMemo(() => filtrarDestinos(termo), [termo]);

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background relative overflow-hidden p-4">
      {/* Background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Floating circles */}
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-primary/5"
            style={{
              width: Math.min(100 + i * 50, 300),
              height: Math.min(100 + i * 50, 300),
              left: `${10 + i * 15}%`,
              top: `${20 + (i % 3) * 20}%`,
            }}
            animate={{
              y: [0, -20, 0],
              scale: [1, 1.05, 1],
              opacity: [0.3, 0.5, 0.3],
            }}
            transition={{
              duration: 4 + i,
              repeat: Infinity,
              ease: "easeInOut",
              delay: i * 0.5,
            }}
          />
        ))}
        
        {/* Grid pattern */}
        <div 
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)`,
            backgroundSize: '50px 50px',
          }}
        />
      </div>

      {/* Content */}
      <motion.div 
        className="relative z-10 text-center px-4 sm:px-6 max-w-lg w-full"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.25, 0.1, 0.25, 1] }}
      >
        {/* 404 Number with animation */}
        <motion.div
          className="relative mb-6 sm:mb-8"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <motion.span
            className="text-[120px] sm:text-[180px] md:text-[240px] font-bold leading-none bg-gradient-to-br from-primary via-primary/70 to-primary/40 bg-clip-text text-transparent select-none"
            animate={{ 
              backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
            }}
            transition={{ duration: 5, repeat: Infinity }}
            style={{ backgroundSize: "200% 200%" }}
          >
            404
          </motion.span>
          
          {/* Glow effect */}
          <div className="absolute inset-0 blur-3xl bg-primary/20 -z-10" />
          
          {/* Floating icon */}
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            animate={{ 
              y: [-10, 10, -10],
              rotate: [0, 5, -5, 0],
            }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <MapPin className="w-10 h-10 sm:w-16 sm:h-16 text-primary/30" />
          </motion.div>
        </motion.div>

        {/* Text content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
        >
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-foreground mb-2 sm:mb-3">
            Página não encontrada
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-muted-foreground mb-6 sm:mb-8">
            Parece que você se perdeu no caminho. A página que você está procurando não existe ou foi movida.
          </p>
        </motion.div>

        {/* Action buttons */}
        {/* Etapa 029 do plano de UX: o Voltar usa a pilha do app e so aparece
            quando ha para onde voltar. Em acesso direto (link colado, favorito,
            notificacao do navegador) `navigate(-1)` era um no-op e a tela ficava
            sem saida; o campo de busca acima cobre o resto. */}
        <motion.div
          className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.5 }}
        >
          <Button
            size="lg"
            onClick={() => navigate("/")}
            className="gap-2 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-shadow min-h-[48px] w-full sm:w-auto"
          >
            <Home className="w-5 h-5" />
            Ir para o Início
          </Button>
          {canGoBack && (
            <Button
              size="lg"
              variant="outline"
              onClick={() => goBack("pagina")}
              className="gap-2 min-h-[48px] w-full sm:w-auto"
            >
              <ArrowLeft className="w-5 h-5" />
              Voltar
            </Button>
          )}
        </motion.div>

        {/* Etapa 182: busca de destino — erro de endereco deixa de ser beco. */}
        <motion.div
          className="mt-6 sm:mt-8 text-left"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.4 }}
        >
          <label htmlFor="busca-404" className="sr-only">
            Buscar uma tela
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="busca-404"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              placeholder="Buscar uma tela: clientes, coletas, custos…"
              autoComplete="off"
              className="pl-9 min-h-[44px]"
            />
          </div>
          <p className="mt-3 text-xs font-medium text-muted-foreground">
            {termo.trim() ? "Resultados" : "Telas mais usadas"}
          </p>
          {destinos.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {destinos.map((destino) => (
                <Button
                  key={destino.caminho}
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(destino.caminho)}
                  className="min-h-[40px]"
                >
                  {destino.rotulo}
                </Button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Nada encontrado para “{termo.trim()}”. Tente “clientes”, “coletas”
              ou “custos”.
            </p>
          )}
        </motion.div>

        {/* Path info */}
        <motion.div
          className="mt-6 sm:mt-8 p-3 sm:p-4 bg-muted/50 rounded-xl border border-border"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          <p className="text-xs text-muted-foreground font-mono break-all">
            Caminho: <span className="text-foreground">{location.pathname}</span>
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default NotFound;
