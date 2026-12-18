# NestBalance: guia de continuidade

Retrato documental de 17/12/2026. O [README](../README.md) e os documentos do produto continuam canônicos. Este guia não certifica publicação em produção nem completa lacunas sem fonte.

## Produto e limites
Finanças pessoais e familiares. Não confundir com NestFinance, que trata operações de organizações. Preserve separação dos usuários, navegador sem credenciais administrativas e funcionamento offline conforme o produto.

## Fontes e estado
[Linha estável 1.2.x](RELEASE_1.2.md) · [Métricas sem dados privados](PRODUCT_METRICS.md) · [Readiness de runtime](RUNTIME_READINESS.md). O release estável vem de production, não da versão que aparece em main.

## Próximo passo e aceite
Antes de promover, confirme o release GitHub, gate de produção, regras e o fluxo autenticado. Use casos sintéticos e valide a separação familiar; a homologação de Hosting não publica regras compartilhadas.

## Como trabalhar
Leia o AGENTS, confirme a implementação e os testes do módulo e faça a menor alteração necessária. Diferencie planejado, integrado, publicado e validado no ambiente real. Não copie segredos ou dados privados para a documentação. Não altere release, cobrança ou integrações sem escopo explícito.
