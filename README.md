<p align="center">
  <img src="public/logo-lg.png" alt="Use Mana Logo" width="200" />
</p>

<h1 align="center">Use Mana - E-commerce</h1>

<p align="center">
  <strong>E-commerce completo de moda fitness com painel administrativo, pagamentos integrados e frete tabelado.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.5-black?logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19.3-61DAFB?logo=react" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?logo=tailwindcss" alt="Tailwind" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F?logo=drizzle" alt="Drizzle ORM" />
</p>

---

## 📋 Índice

- [Sobre o Projeto](#-sobre-o-projeto)
- [Funcionalidades](#-funcionalidades)
- [Códigos de barras das variantes](#-códigos-de-barras-das-variantes)
- [Tecnologias](#-tecnologias)
- [Arquitetura](#-arquitetura)
- [Estrutura do Projeto](#-estrutura-do-projeto)
- [Pré-requisitos](#-pré-requisitos)
- [Instalação e Configuração](#-instalação-e-configuração)
- [Variáveis de Ambiente](#-variáveis-de-ambiente)
- [Banco de Dados](#-banco-de-dados)
- [Painel Administrativo](#-painel-administrativo)
- [Integrações](#-integrações)
- [Scripts Disponíveis](#-scripts-disponíveis)
- [Deploy](#-deploy)

---

## 🎯 Sobre o Projeto

**Use Mana** é uma plataforma de e-commerce moderna e completa, desenvolvida especificamente para o segmento de **moda fitness**. A aplicação oferece uma experiência de compra premium com design dark mode, sistema de variantes de produtos (cores, tamanhos, estoque), carrinho de compras inteligente, checkout pelo Mercado Pago e frete tabelado por CEP.

### Diferenciais

- 🛒 **Carrinho inteligente** com persistência no banco de dados vinculado ao usuário
- 🎨 **Variantes de produto** com múltiplas cores, tamanhos e controle de estoque por SKU
- 💳 **Gateway de pagamento Mercado Pago** — PIX, cartão e boleto
- 🚚 **Frete tabelado** por região e opção de retirada no balcão
- 🧾 **Ponto de Venda (PDV)** para registrar vendas presenciais pelo painel administrativo
- 📍 **Consulta de cidade pelo CEP** no checkout, com frete tabelado por localidade no Pará
- 📦 **Painel admin completo** com dashboard de métricas, gestão de pedidos, produtos, categorias, banners e clientes
- 🔔 **Notificações de pedidos em tempo real** no painel, com atualização automática da lista e estado de leitura por administrador
- 📦 **Reserva de estoque por 15 minutos** para pedidos pendentes, calculada diretamente nas consultas e no checkout
- 🔐 **Ações administrativas protegidas no servidor**, incluindo pedidos, catálogo, banners, usuários e upload de imagens
- 🏷️ **Códigos de barras por variante** com geração automática, regeneração, visualização e impressão de etiquetas
- 🔐 **Autenticação robusta** com Better Auth (e-mail/senha + Google OAuth)
- ☁️ **Upload de imagens** para Cloudflare R2 via Better Upload
- 📱 **Design responsivo** mobile-first com tema dark premium
- 🔍 **Busca de produtos** com pesquisa em tempo real
- 📊 **Dashboard analítico** com receita, top produtos e últimos pedidos

---

## ✨ Funcionalidades

### Loja (Cliente)

| Funcionalidade | Descrição |
|---|---|
| **Catálogo de Produtos** | Listagem com filtro por categoria, mais vendidos e novos produtos |
| **Página de Produto** | Detalhes completos com galeria de imagens, seletor de cor/tamanho e preço com desconto |
| **Carrinho de Compras** | Sidebar com adição, remoção, ajuste de quantidade e cálculo automático de totais |
| **Busca** | Pesquisa de produtos por nome em tempo real |
| **Checkout** | Fluxo completo com seleção de endereço, consulta de CEP, frete tabelado e pagamento |
| **Consulta de CEP e frete** | Consulta cidade e estado pelo ViaCEP e calcula uma tarifa fixa conforme a localidade |
| **Meus Pedidos** | Histórico de pedidos com status (pendente, pago, cancelado) |
| **Endereços** | CRUD completo de endereços de entrega com CPF/CNPJ |
| **Promoções** | Banner carrossel com promoções ativas na homepage |
| **Autenticação** | Login via Google OAuth ou e-mail/senha |

### Painel Administrativo

| Funcionalidade | Descrição |
|---|---|
| **Dashboard** | Visão geral com total de produtos, pedidos, receita e clientes |
| **Gestão de Produtos** | CRUD completo de produtos com variantes (cor, tamanho, preço, custo, estoque) |
| **Código de Barras das Variantes** | Geração automática exclusiva, regeneração, visualização e impressão de etiquetas |
| **Gestão de Categorias** | Criar, editar e excluir categorias com imagem |
| **Gestão de Pedidos** | Visualizar todos os pedidos, detalhes e atualizar status |
| **Notificações de pedidos** | Receber novos pedidos em tempo real, acompanhar não lidos e abrir o pedido correspondente |
| **Gestão de Banners** | Criar, editar, ativar/desativar e excluir banners promocionais |
| **Gestão de Clientes** | Listagem de clientes cadastrados |
| **Cadastro de usuários** | Criar usuários pelo painel, com acesso restrito a administradores |
| **Ponto de Venda (PDV)** | Registrar vendas presenciais para clientes, com seleção de produtos, forma de pagamento e retirada ou entrega |
| **Comprovante do PDV** | Pré-visualizar e imprimir o comprovante da venda |
| **Upload de Imagens** | Upload drag-and-drop para Cloudflare R2 |
| **Top Produtos** | Ranking dos produtos mais vendidos baseado nos pedidos |

As operações administrativas são autorizadas no servidor; esconder uma tela ou botão
no painel não substitui a validação de sessão e de papel (`admin`) nas Server Actions
e rotas protegidas. O usuário inicial deve ser promovido manualmente no banco. Veja
o script [ADMIN_SETUP.sql](./ADMIN_SETUP.sql).

### Consulta de CEP e frete tabelado

No checkout, o CEP do endereço selecionado é consultado no **ViaCEP** para identificar a cidade e o estado. A entrega está disponível para CEPs do **Pará (PA)** e usa estas tarifas fixas:

| Localidade | Modalidade | Frete |
|---|---|---:|
| São Sebastião da Boa Vista | Motoboy | R$ 5,00 |
| Demais localidades do Pará | Barco | R$ 10,00 |

CEPs inválidos, não encontrados ou fora do Pará não são aceitos para esse cálculo.

### Ponto de Venda (PDV)

O PDV fica no painel administrativo, em `/admin/pdv`. O fluxo permite selecionar um cliente, buscar e adicionar produtos ao carrinho, escolher entre **retirada no balcão** (frete grátis) e **entrega no endereço** (frete tabelado), registrar a forma de pagamento e finalizar a venda. Ao concluir, o sistema registra o pedido, atualiza o estoque, limpa o carrinho e oferece a prévia ou impressão do comprovante.

### Códigos de barras das variantes

Cada variante de produto possui um código de barras exclusivo. Ao criar uma variante, o sistema gera automaticamente um código no padrão `M` seguido de caracteres aleatórios seguros. Na edição, o código existente é preservado e pode ser regenerado pelo botão ao lado do campo.

- Geração automática e regeneração manual no formulário de variantes
- Validação de duplicidade no servidor e índice único no banco de dados
- Renderização automática em **EAN-13** quando o valor atende ao formato ou em **Code 128** nos demais casos
- Visualização por meio da ação **Cod. Barras** no painel administrativo e na página da variante
- Impressão de etiquetas com nome da variante e quantidade configurável de 1 a 100 cópias
- Impressão limpa, isolada do restante da interface por meio de estilos específicos para o modo de impressão

---

## 🛠 Tecnologias

### Core

| Tecnologia | Versão | Finalidade |
|---|---|---|
| [Next.js](https://nextjs.org) | 16.5 | Framework React com App Router e Server Actions |
| [React](https://react.dev) | 19.3 | Biblioteca de UI com Server Components |
| [TypeScript](https://typescriptlang.org) | 5.x | Tipagem estática |
| [Tailwind CSS](https://tailwindcss.com) | 4.x | Estilização utility-first |

### Banco de Dados

| Tecnologia | Finalidade |
|---|---|
| [PostgreSQL](https://postgresql.org) | Banco de dados relacional |
| [Drizzle ORM](https://orm.drizzle.team) | ORM type-safe com queries relacionais |
| [Drizzle Kit](https://orm.drizzle.team/kit-docs/overview) | Migrações e gerenciamento de schema |

### Autenticação

| Tecnologia | Finalidade |
|---|---|
| [Better Auth](https://better-auth.com) | Autenticação com e-mail/senha e Google OAuth |

### Pagamentos

| Tecnologia | Finalidade |
|---|---|
| [Mercado Pago](https://www.mercadopago.com.br/developers) | Gateway de pagamento (PIX, cartão, boleto) |

### Entrega

| Tecnologia | Finalidade |
|---|---|

### Storage

| Tecnologia | Finalidade |
|---|---|
| [Cloudflare R2](https://developers.cloudflare.com/r2/) | Armazenamento de imagens de produtos |
| [Better Upload](https://better-upload.js.org) | Client/Server para upload de arquivos |
| [AWS SDK S3](https://aws.amazon.com/sdk-for-javascript/) | Client compatível com R2 |

### UI & Componentes

| Tecnologia | Finalidade |
|---|---|
| [shadcn/ui](https://ui.shadcn.com) | Componentes acessíveis e customizáveis (Dialog, Sheet, Tabs, Table, etc.) |
| [Radix UI](https://radix-ui.com) | Primitivos de UI acessíveis |
| [Lucide React](https://lucide.dev) | Biblioteca de ícones |
| [Embla Carousel](https://embla-carousel.com) | Carrossel de imagens com auto-scroll |
| [Sonner](https://sonner.emilkowal.dev) | Notificações toast |
| [bwip-js](https://bwip-js.metafloor.com/) | Geração de códigos de barras EAN-13 e Code 128 |

### Formulários & Validação

| Tecnologia | Finalidade |
|---|---|
| [React Hook Form](https://react-hook-form.com) | Gerenciamento de formulários performático |
| [Zod](https://zod.dev) | Validação de schemas com inferência de tipos |
| [@hookform/resolvers](https://github.com/react-hook-form/resolvers) | Integração Zod + React Hook Form |

### State Management & Data Fetching

| Tecnologia | Finalidade |
|---|---|
| [TanStack React Query](https://tanstack.com/query) | Cache, mutations e invalidação de queries |
| [Next.js Server Actions](https://nextjs.org/docs/app/building-your-application/data-fetching/server-actions) | Mutações server-side type-safe |

### Fontes & Tipografia

| Fonte | Uso |
|---|---|
| [Outfit](https://fonts.google.com/specimen/Outfit) | Fonte principal (corpo) |
| [Montserrat](https://fonts.google.com/specimen/Montserrat) | Títulos e headings |
| [Geist](https://vercel.com/font) | Código e monospace |

### Dev Tools

| Tecnologia | Finalidade |
|---|---|
| [ESLint](https://eslint.org) | Linting de código |
| [Prettier](https://prettier.io) | Formatação de código |
| [prettier-plugin-tailwindcss](https://github.com/tailwindlabs/prettier-plugin-tailwindcss) | Ordenação de classes Tailwind |
| [eslint-plugin-simple-import-sort](https://github.com/lydell/eslint-plugin-simple-import-sort) | Ordenação automática de imports |
| [tsx](https://github.com/privatenumber/tsx) | Execução de scripts TypeScript (seed) |

---

## 🏗 Arquitetura

```
┌─────────────────────────────────────────────────────────┐
│                      CLIENTE (Browser)                  │
│  React 19 · TanStack Query · React Hook Form · shadcn   │
└──────────────┬──────────────────────────────┬───────────┘
               │ Server Components            │ Mutations
               │ & RSC Streaming              │ (Server Actions)
┌──────────────▼──────────────────────────────▼───────────┐
│                   NEXT.JS 16 (App Router)               │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  ┌────────┐ │
│  │  Pages   │  │  API     │  │  Server   │  │ Middle │ │
│  │ (SSR/RSC)│  │  Routes  │  │  Actions  │  │  ware  │ │
│  └────┬─────┘  └────┬─────┘  └─────┬─────┘  └────┬───┘ │
└───────┼─────────────┼──────────────┼─────────────┼──────┘
        │             │              │             │
┌───────▼─────────────▼──────────────▼─────────────▼──────┐
│                    CAMADA DE DADOS                       │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────┐ │
│  │ Drizzle ORM │  │ Better Auth │  │ Better Upload    │ │
│  │ (PostgreSQL)│  │ (Sessions)  │  │ (Cloudflare R2)  │ │
│  └──────┬──────┘  └──────┬──────┘  └────────┬─────────┘ │
└─────────┼────────────────┼──────────────────┼───────────┘
          │                │                  │
┌─────────▼────┐  ┌───────▼──────┐  ┌────────▼─────────┐
│  PostgreSQL  │  │ Google OAuth │  │  Cloudflare R2   │
└──────────────┘  └──────────────┘  └──────────────────┘

┌─────────────────────────────────────────────────────────┐
│                  INTEGRAÇÕES EXTERNAS                    │
│  ┌──────────────┐          ┌──────────────────┐          │
│  │ Mercado Pago │          │ Frete tabelado   │          │
│  │ (Pagamentos) │          │ (ViaCEP)         │          │
│  └──────────────┘          └──────────────────┘          │
└─────────────────────────────────────────────────────────┘
```

---

## 📁 Estrutura do Projeto

```
use-mana-ecommerce/
├── drizzle/                    # Migrações do banco de dados
├── public/                     # Assets estáticos (logos, banners)
├── src/
│   ├── actions/                # Server Actions (35+ ações)
│   │   ├── add-cart-product/       # Adicionar produto ao carrinho
│   │   ├── create-product/         # Criar produto (admin)
│   │   ├── finish-order/           # Finalizar pedido
│   │   └── ...                     # + 28 outras ações
│   ├── app/                    # Rotas (App Router)
│   │   ├── page.tsx                # Homepage (catálogo)
│   │   ├── layout.tsx              # Layout raiz
│   │   ├── globals.css             # Design system (light/dark)
│   │   ├── admin/                  # Painel administrativo
│   │   │   ├── page.tsx                # Dashboard
│   │   │   ├── products/              # CRUD de produtos
│   │   │   ├── categories/            # CRUD de categorias
│   │   │   ├── orders/                # Gestão de pedidos
│   │   │   ├── banners/               # Gestão de banners
│   │   │   ├── customers/             # Listagem de clientes
│   │   │   └── pdv/                   # Ponto de venda e confirmação de vendas
│   │   ├── authentication/         # Página de login
│   │   ├── product-variant/[slug]/ # Página de detalhe do produto
│   │   ├── cart/                   # Página do carrinho
│   │   ├── checkout/               # Fluxo de checkout
│   │   │   ├── pending/               # Pagamento pendente
│   │   │   ├── success/               # Pagamento confirmado
│   │   │   └── failure/               # Pagamento falhou
│   │   ├── category/               # Filtro por categoria
│   │   ├── search/                 # Resultados de busca
│   │   ├── my-orders/              # Histórico de pedidos
│   │   ├── addreses/               # Gerenciamento de endereços
│   │   └── api/                    # API Routes
│   │       ├── auth/                   # Better Auth handler
│   │       ├── admin/                  # Notificações e eventos em tempo real do admin
│   │       ├── cron/                   # Reconciliação de pedidos pendentes
│   │       ├── mercadopago/            # Checkout, webhook, cancelamento e retorno
│   │       ├── upload/                 # Upload de arquivos (R2)
│   │       └── shipping-address/       # API de endereços
│   ├── components/
│   │   ├── common/                 # Componentes compartilhados
│   │   │   ├── header.tsx              # Header com busca e menu
│   │   │   ├── cart.tsx                # Sidebar do carrinho
│   │   │   ├── carousel.tsx            # Carrossel de promoções
│   │   │   ├── product-item.tsx        # Card de produto
│   │   │   ├── product-list.tsx        # Lista de produtos
│   │   │   ├── category-selector.tsx   # Seletor de categorias
│   │   │   └── auth-google.tsx         # Dialog de login Google
│   │   ├── admin/                  # Componentes do admin
│   │   │   ├── admin-layout.tsx        # Layout com sidebar
│   │   │   ├── app-sidebar.tsx         # Sidebar de navegação
│   │   │   ├── create-product-form.tsx # Formulário de produto
│   │   │   └── ...
│   │   └── ui/                     # shadcn/ui (32 componentes)
│   ├── db/
│   │   ├── index.ts                # Instância do Drizzle
│   │   ├── schema.ts              # Schema completo do banco
│   │   └── seed.ts                # Seed com dados iniciais
│   ├── helpers/
│   │   ├── barcode.ts             # Geração segura de códigos de barras
│   │   └── money.ts               # Formatação de valores (BRL)
│   ├── hooks/
│   │   ├── queries/               # React Query hooks (GET)
│   │   ├── mutations/             # React Query hooks (POST/PUT/DELETE)
│   │   └── use-mobile.ts          # Hook de detecção mobile
│   ├── lib/
│   │   ├── auth.ts                # Configuração Better Auth
│   │   ├── auth-client.ts         # Client-side auth
│   │   ├── admin-auth.ts          # Validação de admin
│   │   ├── lookup-zipcode.ts      # Consulta de CEP e cálculo do frete tabelado
│   │   ├── mercadopago.ts         # Client Mercado Pago
│   │   ├── cloudflare.ts          # Client Cloudflare R2
│   │   └── utils.ts               # Utilitários (cn)
│   └── providers/
│       └── react-query.tsx        # Provider do React Query
├── drizzle.config.ts              # Configuração Drizzle Kit
├── next.config.ts                 # Configuração Next.js
├── components.json                # Configuração shadcn/ui
├── package.json                   # Dependências
└── tsconfig.json                  # Configuração TypeScript
```

---

## 📋 Pré-requisitos

- **Node.js** ≥ 20.9
- **PostgreSQL** ≥ 15 (ou serviço gerenciado como Neon, Supabase, Railway)
- **Conta Cloudflare** com R2 habilitado (para upload de imagens)
- **Conta Google Cloud** com OAuth 2.0 configurado (para login social)
- **Conta Mercado Pago** (para pagamentos)

---

## 🚀 Instalação e Configuração

### 1. Clone o repositório

```bash
git clone https://github.com/Augusto9237/use-mana-ecommerce.git
cd use-mana-ecommerce
```

### 2. Instale as dependências

```bash
npm install
# ou
yarn install
```

### 3. Configure as variáveis de ambiente

Crie um arquivo `.env` na raiz do projeto (veja a seção [Variáveis de Ambiente](#-variáveis-de-ambiente)).

### 4. Execute as migrações do banco

```bash
npx drizzle-kit push
```

### 5. (Opcional) Popule o banco com dados de exemplo

```bash
npm run seed
```

### 6. Inicie o servidor de desenvolvimento

```bash
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000) no navegador.

---

## 🔑 Variáveis de Ambiente

Crie um arquivo `.env` na raiz com as seguintes variáveis:

```env
# ─── Banco de Dados ───────────────────────────────────
DATABASE_URL=postgresql://user:password@host:5432/use_mana
# Conexão dedicada para LISTEN/NOTIFY (Supabase session pooler, porta 5432)
DATABASE_LISTENER_URL=postgresql://user.project-ref:password@session-pooler-host:5432/postgres

# ─── Better Auth ──────────────────────────────────────
BETTER_AUTH_SECRET=sua-chave-secreta
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000

# ─── Google OAuth ─────────────────────────────────────
GOOGLE_CLIENT_ID=seu-google-client-id
GOOGLE_CLIENT_SECRET=seu-google-client-secret

# ─── Mercado Pago ─────────────────────────────────────
MERCADOPAGO_ACCESS_TOKEN=seu-access-token-de-teste
# sandbox (local/dev) ou production (deploy)
MERCADOPAGO_ENVIRONMENT=sandbox
MERCADOPAGO_WEBHOOK_SECRET=segredo-da-assinatura-do-webhook
# Opcional: use uma URL HTTPS pública (necessária para notificações fora do localhost)
MERCADOPAGO_NOTIFICATION_URL=https://sua-loja.example/api/mercadopago/webhook
MERCADOPAGO_CURRENCY=BRL
NEXT_PUBLIC_URL=http://localhost:3000
HOST_URL=http://localhost:3000

# ─── Pedidos pendentes ────────────────────────────────
# Opcional. O padrão e o mínimo aceito são 15 minutos.
PENDING_ORDER_TTL_MINUTES=15

# ─── Cron (Vercel) ─────────────────────────────────────
CRON_SECRET=um-segredo-aleatorio-forte

# ─── Cloudflare R2 (Upload de Imagens) ───────────────
R2_ACCOUNT_ID=seu-account-id
R2_ACCESS_KEY_ID=sua-access-key
R2_SECRET_ACCESS_KEY=sua-secret-key
R2_BUCKET_NAME=nome-do-bucket
R2_PUBLIC_URL=https://imagens.sua-loja.example
NEXT_PUBLIC_R2_PUBLIC_URL=https://imagens.sua-loja.example

```

Além da conexão usada pelas consultas normais, configure `DATABASE_LISTENER_URL`
com uma conexão PostgreSQL direta ou com o session pooler (porta 5432) para as
notificações em tempo real. O pooler transacional não mantém a sessão necessária
para `LISTEN`.

---

## 🗄 Banco de Dados

### Modelo de Dados

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ ACCOUNT : has
    USER ||--o{ SHIPPING_ADDRESS : has
    USER ||--o| CART : has
    USER ||--o{ ORDER : places
    USER ||--o{ NOTIFICATION_READ : reads
    NOTIFICATION ||--o{ NOTIFICATION_READ : tracks

    CATEGORY ||--o{ PRODUCT : contains
    PRODUCT ||--o{ PRODUCT_VARIANT : has

    CART ||--o{ CART_ITEM : contains
    CART_ITEM }o--|| PRODUCT_VARIANT : references

    ORDER ||--o{ ORDER_ITEM : contains
    ORDER_ITEM }o--|| PRODUCT_VARIANT : references
    ORDER }o--|| SHIPPING_ADDRESS : delivers_to

    PRODUCT_VARIANT {
        uuid id PK
        text name
        text color
        jsonb size_in_stock
        int cost_in_cents
        int price_in_cents
        int discount_price_in_cents
        text[] image_url
        text barcode UK
    }

    ORDER {
        uuid id PK
        enum status
        int total_price_in_cents
        int shipping_fee_in_cents
        text payment_id
    }
```

### Tabelas Principais

| Tabela | Descrição |
|---|---|
| `user` | Usuários com role (user/admin) |
| `session` | Sessões de autenticação |
| `account` | Contas vinculadas (Google, e-mail) |
| `verification` | Tokens de verificação |
| `category` | Categorias de produto |
| `product` | Produtos do catálogo |
| `product_variant` | Variantes (cor, tamanho, estoque, preço, imagens e código de barras único) |
| `cart` | Carrinho vinculado ao usuário |
| `cart_item` | Itens do carrinho |
| `shipping_address` | Endereços de entrega |
| `order` | Pedidos com status e dados de entrega |
| `order_item` | Itens de cada pedido |
| `notification` | Notificações administrativas persistentes |
| `notification_read` | Estado de leitura individual por administrador |
| `promotion` | Banners promocionais |

### Migrações

```bash
# Gerar uma nova migração após alterar o schema
npx drizzle-kit generate --name nome_descritivo

# Aplicar o schema ao banco local/de desenvolvimento
npx drizzle-kit push

# Visualizar o banco no Drizzle Studio
npx drizzle-kit studio
```

### Pedidos pendentes e reserva de estoque

Ao finalizar o carrinho, o sistema valida o estoque disponível dentro de uma
transação e considera as quantidades já reservadas por outros pedidos pendentes
que ainda estão dentro do prazo. O prazo padrão e mínimo é de **15 minutos**;
`PENDING_ORDER_TTL_MINUTES` pode aumentá-lo, mas valores menores são ajustados
para 15. Ao vencer, o pedido deixa de reservar estoque e não pode iniciar o
checkout, mesmo que a rotina de cron ainda não o tenha processado.

O webhook do Mercado Pago confirma o pagamento somente após consultar a API,
validar moeda e valor e verificar a referência do pedido. A confirmação é
idempotente, baixa o estoque disponível e registra para revisão pagamentos
tardios ou diferenças de estoque.

`GET /api/cron` exige `Authorization: Bearer <CRON_SECRET>`. A rotina consulta
pagamentos expirados no Mercado Pago: confirma pagamentos aprovados válidos,
mantém pagamentos ainda em andamento e cancela apenas quando não encontra
pagamento ativo. Erros de consulta não cancelam pedidos; eles ficam para uma
próxima execução. O cron atual da Vercel roda diariamente, portanto a reserva
vence no prazo definido independentemente de quando a limpeza de status ocorrer.

### Notificações de pedidos em tempo real

O layout persistente de `/admin` mantém uma conexão WebSocket compartilhada entre
as navegações do painel. Novos pedidos geram um toast, atualizam a lista exibida e
podem ser abertos diretamente pela notificação. O administrador pode marcar uma
ou todas como lidas; a leitura é individual por usuário.

Os pedidos feitos no checkout gravam o pedido e os itens em uma transação. A
notificação administrativa é criada em seguida, em uma transação separada, para
que uma falha no sistema de notificações não impeça a finalização do pedido; a
falha fica registrada no log do servidor. O PostgreSQL publica apenas o ID da
notificação em `admin_notifications`; a tabela `notification` permanece como
fonte persistente para sincronização, paginação e recuperação após desconexões.
Quando o WebSocket não está saudável, o navegador usa polling HTTP como fallback.
O PDV não gera notificações de pedidos da loja.

`DATABASE_URL` pode continuar usando o pooler transacional do Supabase (porta
6543) para consultas normais. `DATABASE_LISTENER_URL` deve ser uma conexão
PostgreSQL direta ou o **session pooler** do Supabase (porta 5432); o modo
transacional não mantém a sessão necessária para `LISTEN`. Copie a URL de
conexão correspondente no painel Supabase e configure essa variável localmente
e nos ambientes de produção/preview da Vercel. Não use a URL de transação para
o listener.

Para criar e aplicar a estrutura:

```bash
npx drizzle-kit generate --name add_admin_notifications
npx drizzle-kit push
```

O deploy usa WebSockets nativos da Vercel (`@vercel/functions` com `ws`) e
Fluid Compute, habilitado em `vercel.json`. As conexões são encerradas quando a
Function alcança seu limite de duração; no plano Hobby esse limite é 300
segundos. O navegador reconecta com backoff e recupera eventos pela API. O
polling HTTP de 30 segundos é usado somente enquanto o WebSocket não está
saudável. Cada instância ativa mantém no máximo um listener PostgreSQL
compartilhado por suas conexões WebSocket.

Para testar WebSockets localmente, use Vercel CLI 54.14.2 ou superior com
`npx vercel@latest dev`; `next dev` não implementa o upgrade WebSocket da
Vercel e só permite validar o fallback HTTP.

---

## 🔧 Painel Administrativo

### Acesso

1. Faça login com uma conta existente
2. Promova o usuário para admin no banco:

```sql
UPDATE "user" SET role = 'admin' WHERE email = 'seu-email@example.com';
```

3. Acesse via menu lateral → **"Painel Admin"** ou diretamente em `/admin`

### Rotas do Admin

| Rota | Funcionalidade |
|---|---|
| `/admin` | Dashboard com métricas e últimos pedidos |
| `/admin/products` | Listagem e gestão de produtos |
| `/admin/products/[id]/variants` | Variantes de um produto |
| `/admin/categories` | Gestão de categorias |
| `/admin/orders` | Gestão de pedidos |
| `/admin/banners` | Gestão de banners e promoções |
| `/admin/customers` | Listagem de clientes |
| `/admin/pdv` | Ponto de venda: seleção de cliente e produtos |
| `/admin/pdv/confimation` | Confirmação da venda, pagamento, entrega e comprovante |

O acesso às rotas e operações administrativas requer uma sessão autenticada com
papel `admin`. Para promover uma conta inicial, atualize seu `role` com o script
[ADMIN_SETUP.sql](./ADMIN_SETUP.sql).

---

## 🔌 Integrações

### Mercado Pago

- **Recomendação: Checkout Pro.** É a solução ideal para esta loja: a API de Preferências cria o checkout hospedado pelo Mercado Pago, reduzindo o escopo de tratamento de dados de cartão pela aplicação e permitindo oferecer os meios habilitados para a conta (como Pix e cartões).
- O checkout é iniciado em `POST /api/mercadopago/checkout`; o pedido é criado no servidor com os preços do banco de dados e seu UUID é enviado como `external_reference`.
- A preferência de pagamento expira junto com a janela de pagamento do pedido; pedidos pagos, cancelados ou vencidos não podem iniciar um checkout novo.
- O webhook `POST /api/mercadopago/webhook` valida a assinatura, consulta o pagamento diretamente no Mercado Pago e só então confirma o pedido e baixa o estoque. O retorno do navegador não confirma pagamento.
- Pagamentos pendentes continuam como pendentes; pedidos só viram pagos após confirmação do webhook.
- Cancelamento e reembolso pelo Mercado Pago, além da reconciliação de pagamentos pela rotina de cron.

#### Configuração e teste

1. No [painel de desenvolvedores](https://www.mercadopago.com.br/developers/panel), crie uma aplicação para **pagamentos online**, escolha **Checkout Pro** e obtenha as credenciais de teste. A integração existente foi feita para loja própria, não para uma plataforma de e-commerce de terceiros.
2. No `.env` local, use o Access Token de teste e `MERCADOPAGO_ENVIRONMENT=sandbox`. Para testar a compra, use contas de teste de vendedor e comprador do Mercado Pago; não use credenciais reais em testes.
3. Configure o tópico **Pagamentos (`payment`)** em Webhooks para `https://SEU-DOMINIO/api/mercadopago/webhook` e copie a chave secreta de assinatura para `MERCADOPAGO_WEBHOOK_SECRET`. Em desenvolvimento local, exponha o servidor com um túnel HTTPS e use a URL pública correspondente em `MERCADOPAGO_NOTIFICATION_URL`.
4. Faça uma compra de teste e confira se um pagamento aprovado atualiza o pedido para `paid` e baixa o estoque; pagamentos pendentes ou recusados não devem confirmar o pedido. O webhook precisa estar acessível publicamente via HTTPS.
5. Ao publicar, configure o Access Token de produção, `MERCADOPAGO_ENVIRONMENT=production`, `NEXT_PUBLIC_URL` com o domínio HTTPS da loja e o webhook de produção. Guarde Access Token e segredo apenas em variáveis de ambiente do servidor; nunca os exponha no frontend ou no Git.

Referências oficiais: [Checkout Pro — criar preferência](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/create-payment-preference), [meios de pagamento](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/additional-settings/payment-methods) e [notificações](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications).

### ViaCEP e frete tabelado

- Consulta a cidade e a UF do endereço pelo CEP informado
- Aceita CEPs do Pará e calcula tarifa fixa: **R$ 5,00** para São Sebastião da Boa Vista (motoboy) e **R$ 10,00** para as demais localidades (barco)
- CEPs inválidos, não encontrados ou de outros estados são rejeitados

### Cloudflare R2

- Upload de imagens de produtos via **Better Upload**
- Interface drag-and-drop no painel admin
- Suporte a múltiplas imagens por variante de produto

### Códigos de barras

- Geração criptograficamente aleatória no navegador para novas variantes
- Conversão para EAN-13 ou Code 128 pelo `bwip-js`
- Código único por variante, com validação no formulário e no servidor
- Pré-visualização e impressão de 1 a 100 etiquetas por vez

---

## 📜 Scripts Disponíveis

| Script | Comando | Descrição |
|---|---|---|
| Dev | `npm run dev` | Inicia o servidor de desenvolvimento |
| Build | `npm run build` | Gera o build de produção |
| Start | `npm run start` | Inicia o servidor de produção |
| Lint | `npm run lint` | Executa o ESLint |
| Seed | `npm run seed` | Popula o banco com dados de exemplo |

---

## 🚀 Deploy

### Vercel (Recomendado)

A maneira mais simples de fazer deploy é usando a [Vercel](https://vercel.com):

1. Faça push do projeto para o GitHub
2. Importe o projeto na Vercel
3. Configure as variáveis de ambiente, incluindo `CRON_SECRET`
4. Deploy automático a cada push

O `vercel.json` agenda `/api/cron` diariamente à meia-noite UTC para reconciliar
pedidos pendentes expirados e verificar novamente pedidos cancelados nas últimas
48 horas que ainda não têm pagamento registrado. Se encontrar um pagamento
aprovado com valor e moeda correspondentes, o sistema recupera o pedido como
pago, baixa o estoque e exige revisão administrativa antes da expedição. A
checagem dos cancelados é repetida no máximo a cada 20 horas. A reserva de
estoque e a validade do checkout vencem após 15 minutos por padrão,
independentemente do horário da rotina. Para executar o cron com mais frequência,
ajuste o agendamento conforme o plano Vercel. A Vercel envia `CRON_SECRET` como
token Bearer; configure o mesmo segredo nas variáveis de ambiente de produção.

### Outras Plataformas

O projeto é compatível com qualquer plataforma que suporte Next.js 16:
- **Railway** — com PostgreSQL integrado
- **Render** — com banco PostgreSQL gerenciado
- **AWS Amplify** — com RDS PostgreSQL
- **Docker** — containerização completa

---

## 📄 Licença

Este projeto é privado e de uso exclusivo da **Use Mana**.

---

<p align="center">
  Desenvolvido por <strong>Augusto Sousa</strong>
</p>
