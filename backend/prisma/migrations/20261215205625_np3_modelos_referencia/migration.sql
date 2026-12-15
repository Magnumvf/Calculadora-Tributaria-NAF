-- CreateTable
CREATE TABLE "profissoes" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "usaFatorR" BOOLEAN NOT NULL DEFAULT false,
    "anexoPadrao" TEXT,
    "aliquotaPadrao" DOUBLE PRECISION,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "profissoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parametros_tributarios" (
    "id" SERIAL NOT NULL,
    "chave" TEXT NOT NULL,
    "grupo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "limite" DOUBLE PRECISION,
    "deducao" DOUBLE PRECISION,
    "anoVigencia" INTEGER NOT NULL DEFAULT 2026,

    CONSTRAINT "parametros_tributarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "simulacoes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "profissaoId" INTEGER,
    "tipoProfissao" TEXT NOT NULL,
    "faturamento" DOUBLE PRECISION NOT NULL,
    "custos" DOUBLE PRECISION,
    "folha" DOUBLE PRECISION,
    "impostoPF" DOUBLE PRECISION NOT NULL,
    "impostoPJ" DOUBLE PRECISION NOT NULL,
    "melhorOpcao" TEXT NOT NULL,
    "economiaMensal" DOUBLE PRECISION NOT NULL,
    "fatorR" DOUBLE PRECISION,
    "anexo" TEXT,
    "aliquotaPJ" DOUBLE PRECISION,
    "memoriaCalculo" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "simulacoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profissoes_slug_key" ON "profissoes"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "parametros_tributarios_chave_key" ON "parametros_tributarios"("chave");

-- AddForeignKey
ALTER TABLE "simulacoes" ADD CONSTRAINT "simulacoes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "simulacoes" ADD CONSTRAINT "simulacoes_profissaoId_fkey" FOREIGN KEY ("profissaoId") REFERENCES "profissoes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
