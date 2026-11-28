# Deadline Store - Interface

Interface web de estoque e vendas da **Deadline**, loja física em Alegrete (RS), feita com React e TypeScript. Faz parte de um sistema maior: o projeto completo, com a orquestração de produção, está em [estoque-loja](https://github.com/ericpatricio23/estoque-loja). A API fica em [dead-line-store-spring](https://github.com/ericpatricio23/dead-line-store-spring).

## Telas

| Tela | Quem vê | O que faz |
|---|---|---|
| Login | todos | Entrada com usuário e senha individuais |
| Vendas | todos | Registra uma venda com vários itens, calcula o total e baixa o estoque |
| Produtos | administrador | Lista, cadastra, edita e exclui produtos (com confirmação) |
| Histórico | administrador | Vendas por dia, semana e mês; abre as vendas de um dia e permite cancelar uma venda, devolvendo o estoque |
| Usuários | administrador | Cria funcionários e administradores, lista e remove usuários |

A sessão expira sozinha quando a API responde 401, e as abas mudam conforme o perfil.

## Tecnologias

React 19 · TypeScript · Vite · Vitest + Testing Library · ESLint · nginx (em produção) · Docker

## Como rodar localmente

Requisitos: Node 22 e a [API](https://github.com/ericpatricio23/dead-line-store-spring) rodando em `http://localhost:8080`.

```bash
npm ci
cp .env.example .env
npm run dev
```

A interface abre em `http://localhost:5173`.

O endereço da API vem de `VITE_API_URL`. Se a variável não estiver definida, a interface chama `/api` na própria origem, que é o modo usado em produção (o nginx repassa para a API).

## Testes

```bash
npm test          # 186 testes (Vitest)
npm run lint
npm run build     # type check + build
```

O CI executa lint, build e testes a cada push e pull request.

## Imagem Docker e produção

A cada push na `main`, o GitHub Actions testa e, se passar, publica:

```
ghcr.io/ericpatricio23/estoque-web:latest
```

A imagem tem duas etapas (build com Node e servidor nginx sem root), um *healthcheck* e o `nginx.conf` que repassa `/api` para o backend e devolve o `index.html` nas demais rotas. O `.env` nunca entra na imagem (está no `.dockerignore`).

Para subir o sistema completo (interface, API e banco) use o Docker Compose de [estoque-loja](https://github.com/ericpatricio23/estoque-loja).
