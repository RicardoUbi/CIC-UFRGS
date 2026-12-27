import { useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Paper,
  Select,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { FileDown, Pin, RefreshCw, TriangleAlert } from 'lucide-react';
import type { CurriculumCtx, Stats } from '../domain/curriculum';
import { buildPlan, type PlanDisc } from '../domain/plan';
import {
  avaliarPreferencias,
  nextSemesterIdx,
  nextSemesterLabel,
  type EstadoPreferencia,
} from '../domain/preferences';
import { fmtSem } from '../domain/semester';

interface PlanViewProps {
  ctx: CurriculumCtx;
  stats: Stats;
  initialCredits: number;
  onOpenDiscipline: (cod: string) => void;
  onRemovePreference: (cod: string) => void;
}

const PREF_CHIP: Record<EstadoPreferencia, { cls: string; color: string; label: string }> = {
  aplicada: { cls: 'ok', color: 'green', label: 'Entra no próximo semestre' },
  cumprida: { cls: 'sem', color: 'gray', label: 'Já cumprida' },
  cursando: { cls: 'warn', color: 'yellow', label: 'Cursando' },
  inelegivel: { cls: 'warn', color: 'yellow', label: 'Ainda não elegível' },
  desconhecida: { cls: 'danger', color: 'red', label: 'Fora do currículo' },
};

export function PlanView({
  ctx,
  stats,
  initialCredits,
  onOpenDiscipline,
  onRemovePreference,
}: PlanViewProps) {
  // Carga simulada começa no valor do perfil e volta a ele se a configuração mudar.
  const [credDraft, setCredDraft] = useState({ initial: initialCredits, value: initialCredits });
  const credPerSem =
    credDraft.initial === initialCredits ? credDraft.value : initialCredits;
  const setCredPerSem = (value: number) =>
    setCredDraft({ initial: initialCredits, value });
  const [includeElet, setIncludeElet] = useState(false);
  const [, setPlanVersion] = useState(0);

  const options = useMemo(() => {
    const values = new Set([16, 20, 24, 28, initialCredits, credPerSem]);
    return Array.from(values)
      .filter((value) => Number.isFinite(value) && value > 0)
      .sort((a, b) => a - b);
  }, [initialCredits, credPerSem]);

  const nextIdx = nextSemesterIdx(ctx);
  const nextLabel = nextSemesterLabel(ctx);

  const avaliadas = useMemo(() => avaliarPreferencias(ctx, stats), [ctx, stats]);

  // O plano é derivado do estado atual; o botão "Recalcular" força uma nova renderização.
  const blocos = buildPlan(ctx, stats, credPerSem, includeElet, ctx.preferenciasProximoSemestre);

  const totalCred = blocos.reduce((sum, block) => sum + block.cred, 0);
  const lastIdx = blocos[blocos.length - 1]?.idx;

  return (
    <Box component="section" className="view active" id="view-plan">
      <Box className="plan-print-head" aria-hidden="true">
        <Text component="div" className="plan-print-title">
          Plano de Estudos — {ctx.curso.nome}
        </Text>
        <Text component="div" className="plan-print-sub">
          {ctx.perfil.nome} · {ctx.curso.universidade} · Semestre atual:{' '}
          {fmtSem(ctx.perfil.semestreAtual.ano * 2 + (ctx.perfil.semestreAtual.per - 1))} · Carga
          simulada: {credPerSem} créditos/semestre · Eletivas: {includeElet ? 'sim' : 'não'}
        </Text>
      </Box>

      <Group className="plan-controls" align="flex-end" gap="sm" wrap="wrap">
        <Select
          label="Créditos/semestre"
          aria-label="Créditos por semestre na simulação"
          data={options.map((value) => ({ value: String(value), label: String(value) }))}
          value={String(credPerSem)}
          onChange={(value) => setCredPerSem(Number(value) || initialCredits)}
          allowDeselect={false}
          size="sm"
          w={130}
        />
        <Select
          label="Eletivas"
          aria-label="Incluir eletivas na simulação"
          data={[
            { value: 'no', label: 'Não incluir' },
            { value: 'yes', label: 'Incluir' },
          ]}
          value={includeElet ? 'yes' : 'no'}
          onChange={(value) => setIncludeElet(value === 'yes')}
          allowDeselect={false}
          size="sm"
          w={170}
        />
        <Button
          variant="default"
          size="sm"
          onClick={() => setPlanVersion((value) => value + 1)}
          leftSection={<RefreshCw size={14} aria-hidden="true" />}
          mt={{ md: "1.2rem", sm: "1.2rem" }}
        >
          Recalcular
        </Button>
        <Button
          variant="default"
          size="sm"
          className="plan-export-btn"
          onClick={() => window.print()}
          title="Abrir a impressão do navegador para salvar o plano em PDF"
          aria-label="Exportar plano em PDF"
          leftSection={<FileDown size={14} aria-hidden="true" />}
          mt={{ md: "1.2rem", sm: "1.2rem" }}

        >
          Exportar PDF
        </Button>
      </Group>

      {avaliadas.length ? (
        <Paper className="pref-panel">
          <Box className="pref-panel-title">
            <Pin size={15} aria-hidden="true" /> Preferências para {nextLabel}
          </Box>
          <Text component="div" className="history-note" mb={10}>
            Disciplinas fixadas entram primeiro no bloco de {nextLabel}, mesmo acima da carga
            escolhida e mesmo sendo eletivas. O restante do plano é recalculado. O professor
            desejado é só um lembrete: o app não verifica quem vai lecionar no próximo semestre.
          </Text>
          <Box className="pref-list">
            {avaliadas.map((pref) => {
              const chip = PREF_CHIP[pref.estado];
              return (
                <Paper key={pref.cod} className="pref-item">
                  <Box className="pref-item-main">
                    <Box className="pref-item-title">
                      <UnstyledButton
                        type="button"
                        className="link-btn"
                        onClick={() => onOpenDiscipline(pref.cod)}
                        title={`Abrir ${pref.cod}`}
                      >
                        {pref.nome}
                      </UnstyledButton>
                      <span className="pref-code">{pref.cod}</span>
                      <Badge className="chip sem" variant="light" color="gray" radius="sm">
                        {pref.cred} cr
                      </Badge>
                      {pref.eletiva ? (
                        <Badge className="chip info" variant="light" color="ufrgs" radius="sm">
                          Eletiva
                        </Badge>
                      ) : null}
                    </Box>
                    <Text component="div" className="pref-item-meta">
                      {pref.professor
                        ? `Professor desejado: ${pref.professor}`
                        : 'Sem professor desejado'}
                      {pref.motivos.length ? ` · ${pref.motivos.join(' ')}` : ''}
                    </Text>
                  </Box>
                  <Badge
                    className={`chip ${chip.cls}`}
                    variant="light"
                    color={chip.color}
                    radius="sm"
                  >
                    {chip.label}
                  </Badge>
                  <Button
                    className="btn-mini danger"
                    variant="subtle"
                    type="button"
                    onClick={() => onRemovePreference(pref.cod)}
                  >
                    Remover
                  </Button>
                </Paper>
              );
            })}
          </Box>
        </Paper>
      ) : null}

      <Box className="plan-summary">
        <Paper className="plan-summary-item">
          <strong>{blocos.length}</strong>
          <span>semestres</span>
        </Paper>
        <Paper className="plan-summary-item">
          <strong>{totalCred}</strong>
          <span>créditos totais</span>
        </Paper>
        <Paper className="plan-summary-item">
          <strong>{blocos.length ? Math.round(totalCred / blocos.length) : 0}</strong>
          <span>créditos/semestre</span>
        </Paper>
        <Paper className="plan-summary-item">
          <strong>{lastIdx !== undefined ? fmtSem(lastIdx) : '—'}</strong>
          <span>formatura</span>
        </Paper>
      </Box>

      {blocos.length ? (
        <Box className="semesters">
          {blocos.map((block) => {
            const fill = Math.min(100, (block.cred / Math.max(1, credPerSem)) * 100);
            const isNext = block.idx === nextIdx;
            const pinnedCount = block.disc.filter((d) => d.fixada).length;
            const overCap = isNext && pinnedCount > 0 && block.carga > credPerSem;
            return (
              <Paper
                key={block.idx}
                className={`semester ${block.current ? 'current' : ''} ${isNext && pinnedCount ? 'with-pins' : ''
                  }`}
              >
                <Box className="semester-head">
                  <span className="semester-title">{fmtSem(block.idx)}</span>
                  <Badge className="chip cred" variant="light" color="ufrgs" radius="sm">
                    {block.cred} cr
                  </Badge>
                </Box>
                <Box className="semester-sub">
                  {block.current ? (
                    <span className="meta-inline">
                      <RefreshCw size={12} aria-hidden="true" /> Cursando
                    </span>
                  ) : (
                    `${block.disc.length} disciplina(s)`
                  )}
                  {!block.current && pinnedCount ? (
                    <span className="meta-inline">
                      · <Pin size={12} aria-hidden="true" /> {pinnedCount} fixada(s)
                    </span>
                  ) : null}
                </Box>
                {overCap ? (
                  <Alert
                    className="semester-warn"
                    variant="transparent"
                    color="yellow"
                    icon={<TriangleAlert size={13} aria-hidden="true" />}
                    role="status"
                  >
                    Fixadas excedem a carga: {block.carga}/{credPerSem} créditos.
                  </Alert>
                ) : null}
                <Box className="semester-bar">
                  <Box className="semester-bar-fill" style={{ width: `${fill}%` }} />
                </Box>
                <Box className="semester-list">
                  {block.disc.map((disc, index) => (
                    <PlanItem
                      key={`${disc.cod}-${index}`}
                      disc={disc}
                      onOpenDiscipline={onOpenDiscipline}
                    />
                  ))}
                </Box>
              </Paper>
            );
          })}
        </Box>
      ) : (
        <Text component="div" className="empty">
          Nenhuma disciplina pendente.
        </Text>
      )}
    </Box>
  );
}

function PlanItem({
  disc,
  onOpenDiscipline,
}: {
  disc: PlanDisc;
  onOpenDiscipline: (cod: string) => void;
}) {
  return (
    <Paper
      component="div"
      className={`semester-disc ${disc.fixada ? 'fixada' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => onOpenDiscipline(disc.cod)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpenDiscipline(disc.cod);
        }
      }}
    >
      <Box className="semester-disc-row">
        {disc.fixada ? (
          <span className="tag-fixada" title="Fixada para o próximo semestre">
            <Pin size={13} aria-hidden="true" />
          </span>
        ) : null}
        <span className="code">{disc.cod}</span>
        <span className="name" title={disc.nome}>
          {disc.nome}
        </span>
        {disc.marco ? <span className="tag-marco">marco</span> : null}
        <span className="cred">{disc.cred}cr</span>
      </Box>
      {disc.professor ? (
        <Text component="div" className="semester-disc-prof">
          Professor desejado: {disc.professor}
        </Text>
      ) : null}
    </Paper>
  );
}
