## Benchmark Realista e Reprodutível (SpacetimeDB vs Neon vs Supabase)

### 1) Resultado esperado

Você vai sair com um repositório que permite rodar:

* Trilho A (DB-only): banco como persistência e consulta, lógica no app server externo
* Trilho B (Integrated backend): SpacetimeDB com módulo, Postgres com app server equivalente

E gerar, por workload:

* throughput sustentado (ops/s)
* latência p50, p95, p99, p99.9
* taxa de erro e timeouts
* estabilidade sob saturação e recuperação
* cold start e comportamento em burst
* custo estimado por 1M ops e por SLO (com base no plano contratado)

Tudo com artefatos versionados, seeds determinísticos e repetição estatística mínima.

---

### 2) Regras de honestidade técnica (o que impede benchmark “de torcida”)

1. Dois trilhos obrigatórios
   Comparar SpacetimeDB com Postgres “puro” sem considerar que SpacetimeDB também assume papel de backend costuma gerar briga infinita. Então o benchmark explicita isso e mede ambos:

* DB-only: “quem é melhor como banco numa arquitetura clássica”
* Integrated: “quem entrega melhor end to end quando o backend e o estado estão mais acoplados”

2. SLO antes de TPS
   Cada teste define um SLO alvo (ex: p95 <= 50 ms e erros <= 0,1%). TPS sem SLO vira marketing.

3. Cauda é o produto
   p99 e p99.9 entram como métricas de primeira classe.

4. Reprodutibilidade operacional
   Sem Terraform, a reprodutibilidade vem de:

* runbook executável via scripts
* preflight rígido (valida região, RTT, quotas, versões e configs)
* snapshots de config e versão por execução
* artefatos assinados com hash

---

### 3) Estrutura do repositório

```
/bench
  /config
    env.example
    platforms.schema.json
    workloads.schema.json
    platforms.json
    workloads.json
  /scripts
    setup/
    seed/
    verify/
    run/
    collect/
    teardown/
  /harness
    cli/
    worker/
    drivers/
      postgres/
      spacetimedb/
    report/
    telemetry/
  /appserver
    /db_only
      api/
      realtime/
      otel/
  /workloads
    W1_oltp_cart/
    W2_feed/
    W3_realtime_state/
    W4_coldstart_burst/
  /schemas
    postgres/
    spacetimedb/
  /artifacts
    runs/<run_id>/
  /docs
    RFC-0001.md
    RUNBOOK.md
    INTERPRETATION.md
```

---

### 4) Configuração via `.env` (sem segredos em repo)

Arquivos:

* `.env` local (não commitado)
* `config/env.example` commitado

Requisitos de segurança:

* redaction obrigatório nos logs e artefatos (nunca salvar credenciais em claro)
* `.env` no `.gitignore`
* `platforms.json` deve referenciar planos e limites, mas sem chaves

Conteúdo mínimo do `.env`:

* endpoints e URLs de conexão
* chaves (Supabase service role, Spacetime API key, etc)
* SSH para loadgens
* parâmetros globais de duração e warmup

---

### 5) Provisionamento manual com paridade controlada

Sem IaC, a paridade vira um “contrato” documentado e verificado.

#### 5.1 Dois modos de paridade (você escolhe e declara no relatório)

* Paridade por custo: escolher tiers com custo mensal semelhante (mais real para decisão de produto)
* Paridade por capacidade: aproximar CPU/RAM/IO, quando os provedores permitirem

O benchmark suporta os dois, mas cada run deve declarar um `parity_mode`.

#### 5.2 `platforms.json` como fonte de verdade

Exemplo de campos:

* `provider`: neon | supabase | spacetimedb
* `region`: ex `us-east-1`
* `plan_name`: texto do plano contratado
* `declared_limits`: conexões, storage, compute class (o que for visível)
* `notes`: observações (ex: pooler habilitado, scale-to-zero, etc)

#### 5.3 Preflight automático (falha o teste se a base estiver errada)

O script `scripts/verify/preflight` deve:

* medir RTT do loadgen para cada endpoint e gravar baseline
* validar região declarada contra o que for possível inferir
* validar conectividade, SSL e versões (Postgres: `SELECT version()`)
* validar presença de pooling quando exigido no perfil
* validar que o dataset foi seedado e tem o tamanho correto
* validar que não há outros testes concorrentes no mesmo projeto (quando detectável)

---

### 6) Arquitetura de execução (controller + workers)

Sem Terraform, o padrão mais limpo é:

* 1 máquina controller (pode ser seu notebook ou uma VM)
* N máquinas loadgen (2 a 10 VMs idênticas) criadas manualmente
* O controller orquestra via SSH:

  * distribui binário/config
  * inicia workers
  * coleta artefatos
  * consolida relatório

#### Componentes

1. `bench` (CLI controller)

* lê `.env`, valida, gera `run_id`
* empurra config para workers
* coordena ramp up, steady state e cooldown
* baixa resultados e consolida

2. `bench-worker` (executa carga)

* roda workload parametrizado
* gera métricas e logs locais
* exporta:

  * histogramas de latência
  * contadores de erro
  * throughput por intervalo
  * uso de recursos do loadgen

3. `appserver` (somente no trilho DB-only)

* implementa lógica equivalente para Postgres e para SpacetimeDB quando necessário
* expõe HTTP e WebSocket
* instrumentação OpenTelemetry (server-side latency)

---

### 7) Perfis de teste (para separar “default” de “tuned” sem confusão)

Dois perfis obrigatórios:

1. `default`

* configurações padrão do provedor + índices essenciais
* pooling padrão (quando aplicável)

2. `tuned`

* tuning documentado e reproduzível, limitado a:

  * índices adicionais
  * parâmetros de pool e timeouts
  * prepared statements e batching
  * ajustes permitidos pelo provedor

Cada mudança deve ser registrada em `config_snapshot.json` no run.

---

### 8) Workloads finais (com contratos claros)

Cada workload tem:

* mix de operações
* distribuição (Zipf, uniforme, etc)
* tamanhos de payload
* concorrência
* ramp pattern
* duração, warmup e cooldown

#### W1: OLTP carrinho e inventário

Objetivo: transações curtas, contenção real, hot keys.

* Mix: 80% reads, 20% writes
* Hot keys: 1% dos itens recebe 30% das operações (Zipf)
* Operações típicas:

  * `GET item`
  * `LIST inventory page`
  * `ADD to cart` (transação)
  * `CHECKOUT` (transação com validações)
* Métricas extras:

  * rollback/abort rate
  * lock contention no Postgres (quando mensurável)

#### W2: Feed e contadores

Objetivo: leitura paginada + escrita de eventos + contadores concorrentes.

* Operações:

  * publish post
  * fetch feed page
  * like/unlike com concorrência
* Índices e paginação devem ser iguais conceitualmente em todos.

#### W3: Realtime state (salas)

Objetivo: medir estado e atualizações em tempo real.

* N conexões WebSocket
* salas com tamanho definido (ex: 50, 200, 1000 usuários)
* tick rate: 10 a 20 updates/s por sala
* broadcast seletivo
* Comparação:

  * Trilho B: SpacetimeDB com módulo
  * Trilho A: Postgres + appserver websocket com a mesma semântica

#### W4: Cold start e burst

Objetivo: capturar penalidades de aquecimento, reconexão e escalonamento.

* fase idle: 10 minutos sem tráfego
* burst: subida instantânea para X conexões e Y ops/s
* métricas:

  * tempo até “p95 estabilizar”
  * taxa de erro no aquecimento
  * reconexões e timeouts

---

### 9) Padrão de execução por teste (para não ficar arbitrário)

Cada run segue um protocolo fixo:

1. preflight
2. setup (schema e módulo)
3. seed (dataset determinístico)
4. warmup (descartado)
5. ramp up (ex: 2 min)
6. steady state (ex: 10 a 20 min)
7. ramp down (ex: 1 min)
8. cooldown e coleta final
9. geração de relatório

Parâmetros controlados por `workloads.json`.

---

### 10) Observabilidade, métricas e custo

#### Métricas primárias (sempre)

* ops/s sustentado
* p50, p95, p99, p99.9
* erro %, timeout %
* jitter (variância da latência)
* recuperação pós saturação (tempo para voltar ao SLO)

#### Métricas de recursos (quando possível)

* CPU, RAM, rede do loadgen e do appserver
* Postgres: conexões ativas, locks, cache hit, checkpoints (se acessível)
* Plataforma: métricas nativas quando disponibilizadas

#### Custo

Sem inventar número.
O relatório deve:

* registrar plano contratado e preço nominal informado por você em `platforms.json`
* estimar custo relativo por 1M ops usando:

  * custo mensal do plano
  * throughput sustentado no SLO
    Isso produz comparações úteis sem fingir precisão contábil.

---

### 11) Estatística e critérios de validade do resultado

Para cada ponto (plataforma, workload, perfil, escala):

* 5 repetições mínimas
* descarta warmup
* reporta média e mediana
* marca como “instável” se:

  * variação do p95 > 10% entre runs, ou
  * erro > limite do SLO em mais de 1 run

Sem isso, o benchmark vira sorteio.

---

### 12) Artefatos por execução (o que fica em `/artifacts/runs/<run_id>`)

Obrigatórios:

* `run.json` (metadados: commit SHA, timestamps, plataforma, workload, perfil, trilho, escala, parity_mode)
* `config_snapshot.json` (configs e limites, com redaction)
* `summary.md` (resultado humano legível)
* `latency_histogram.csv`
* `timeseries_ops.csv`
* `errors.csv`
* `rtt_baseline.json`
* `system_metrics.json` (loadgen + appserver)

O `summary.md` sempre inclui o SLO usado.

---

### 13) Backlog direto para o coding agent (ordem de implementação)

1. Schemas e seed

* Postgres schema + índices base
* SpacetimeDB schema equivalente e módulo base
* seed determinístico (mesma geração para ambos)

2. Harness core

* `bench` CLI (controller)
* `bench-worker` (worker)
* coleta e consolidação de métricas
* redaction de segredos

3. Drivers

* Postgres driver com pooling configurável, batching e prepared statements opcionais
* SpacetimeDB driver via WS/HTTP conforme SDK/protocolo

4. Appserver DB-only

* endpoints e WS para W1, W2, W3
* transações idênticas (mesmas invariantes)

5. Workloads W1 a W4

* configuração via JSON
* ramp up e steady state
* validação de invariantes (ex: carrinho não negativo, contadores coerentes)

6. Observabilidade

* OpenTelemetry no appserver
* coleta de métricas locais nos loadgens
* export de histogramas e timeseries

7. Relatórios

* `summary.md` padronizado
* agregação multi-run com comparação lado a lado

8. RUNBOOK

* instruções humanas para criar projetos e loadgens
* checklist de paridade
* como interpretar resultados sem conclusões erradas

---

### 14) Convenções de nomenclatura (evita confusão depois)

Todo comando leva:

* `--platform neon|supabase|spacetimedb`
* `--track db_only|integrated`
* `--profile default|tuned`
* `--workload W1|W2|W3|W4`
* `--scale 100k|1M|10M`
* `--repeat 5`

Exemplo de execução:

```bash
./bench run --platform neon --track db_only --profile default --workload W1 --scale 1M --repeat 5
./bench run --platform spacetimedb --track integrated --profile default --workload W3 --scale 1M --repeat 5
./bench compare --workload W1 --scale 1M
```

---

### 15) O que esse plano resolve na prática

* Evita benchmark “desonesto” por mismatch de arquitetura, porque mede dois trilhos explicitamente.
* Evita benchmark “não reprodutível”, porque todo run tem snapshot, seeds determinísticos e preflight que barra execução inválida.
* Evita benchmark “de print”, porque exige repetição, estabilidade e SLO.

