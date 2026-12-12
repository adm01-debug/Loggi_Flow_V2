import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { dadosDaColetaRte, temDadosOperacionais } from "./coletaRte.ts";

Deno.test("dadosDaColetaRte le PascalCase do SOAP legado", () => {
  assertEquals(
    dadosDaColetaRte({
      Protocol: 98765,
      Status: "Agendada",
      DriverName: "Carlos",
      VehiclePlate: "ABC1D23",
      Sector: "Filial Curitiba",
      LimitTime: "18:00",
    }),
    {
      protocolo: "98765",
      status: "Agendada",
      motorista: "Carlos",
      placa: "ABC1D23",
      setor: "Filial Curitiba",
      horarioLimite: "18:00",
      tipoBaixa: null,
    },
  );
});

Deno.test("dadosDaColetaRte le camelCase e desembrulha data", () => {
  const dados = dadosDaColetaRte({
    data: { protocol: "123", driverName: "Ana", vehiclePlate: "XYZ9Z99" },
  });
  assertEquals(dados.protocolo, "123");
  assertEquals(dados.motorista, "Ana");
  assertEquals(dados.placa, "XYZ9Z99");
});

Deno.test("dadosDaColetaRte nao inventa campo ausente", () => {
  const dados = dadosDaColetaRte({ Protocol: 1 });
  assertEquals(dados.motorista, null);
  assertEquals(dados.placa, null);
  assertEquals(dados.tipoBaixa, null);
});

Deno.test("temDadosOperacionais ignora payload vazio", () => {
  assertEquals(temDadosOperacionais(dadosDaColetaRte({})), false);
  assertEquals(temDadosOperacionais(dadosDaColetaRte({ Sector: "X" })), true);
});
