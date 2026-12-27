import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { BlocoAgenda, TipoBlocoAgenda } from '../api/types';
import {
  AGENDA_DIAS,
  AGENDA_END_MIN,
  AGENDA_ID_PATTERN,
  AGENDA_SLOTS,
  MAX_AGENDA_BLOCOS,
  chaveDiaHorario,
  combinarDiasHorarios,
  conflita,
  montarBlocosAgenda,
  normalizarBloco,
  parseHora,
  sugerirFim,
  validarBloco,
  validarDiasEHorarios,
  type BlocoAgendaErrors,
  type BlocoAgendaField,
  type BlocoAgendaInput,
  type DiaHorarioCombinado,
  type HorarioErrors,
} from '../domain/agenda';
import type { CurriculumCtx } from '../domain/curriculum';
import {
  opcoesFim,
  rotuloCombo,
  rotuloDiaHora,
  type AgendaPreset,
  type ConflitoExterno,
  type HorarioRow,
} from '../utils/agendaBlockForm';

export interface UseAgendaBlockFormOptions {
  ctx: CurriculumCtx;
  agenda: BlocoAgenda[];
  initial?: BlocoAgenda | null;
  preset?: AgendaPreset;
  onSave: (bloco: BlocoAgenda) => void;
  onSaveMany: (blocos: BlocoAgenda[]) => void;
  onRemove: (id: string) => void;
  onOpenDiscipline: (cod: string) => void;
  onClose: () => void;
}

export function useAgendaBlockForm({
  ctx,
  agenda,
  initial,
  preset,
  onSave,
  onSaveMany,
  onRemove,
  onOpenDiscipline,
  onClose,
}: UseAgendaBlockFormOptions) {
  const editing = !!initial;
  const inicioInicial = initial?.inicio ?? preset?.inicio ?? '07:30';
  const fimInicial = initial?.fim ?? preset?.fim ?? sugerirFim(inicioInicial);

  const [tipo, setTipo] = useState<TipoBlocoAgenda>(initial?.tipo ?? preset?.tipo ?? 'disciplina');
  // Campos do modo edição (um único bloco).
  const [dia, setDia] = useState<number>(initial?.dia ?? preset?.dia ?? 1);
  const [inicio, setInicio] = useState(inicioInicial);
  const [fim, setFim] = useState(fimInicial);
  // Campos do modo adição (vários dias × vários horários).
  const [dias, setDias] = useState<number[]>(() => [initial?.dia ?? preset?.dia ?? 1]);
  const proximaChaveHorario = useRef(1);
  const [horarios, setHorarios] = useState<HorarioRow[]>(() => [
    { key: 0, inicio: inicioInicial, fim: fimInicial },
  ]);
  const [errosDias, setErrosDias] = useState<string | undefined>(undefined);
  const [errosHorarios, setErrosHorarios] = useState<Record<number, HorarioErrors>>({});
  const [excluidos, setExcluidos] = useState<Set<string>>(() => new Set());

  const [cod, setCod] = useState(initial?.cod ?? '');
  const [nome, setNome] = useState(initial?.nome ?? '');
  const [responsavel, setResponsavel] = useState(initial?.responsavel ?? '');
  const [local, setLocal] = useState(initial?.local ?? '');
  const [observacao, setObservacao] = useState(initial?.observacao ?? '');
  const [errors, setErrors] = useState<BlocoAgendaErrors>({});

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function clearError(field: BlocoAgendaField) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function changeTipo(next: TipoBlocoAgenda) {
    setTipo(next);
    clearError('tipo');
    clearError('cod');
  }

  function changeDia(value: string) {
    setDia(Number(value));
    clearError('dia');
  }

  function changeInicio(value: string) {
    setInicio(value);
    clearError('inicio');
    clearError('fim');
    const fimAtual = parseHora(fim);
    const novoInicio = parseHora(value);
    if (fimAtual === null || novoInicio === null || fimAtual <= novoInicio) {
      setFim(sugerirFim(value));
    }
  }

  function changeFim(value: string) {
    setFim(value);
    clearError('fim');
  }

  function changeNome(value: string) {
    setNome(value);
    clearError('nome');
  }

  function changeResponsavel(value: string) {
    setResponsavel(value);
    clearError('responsavel');
  }

  function changeLocal(value: string) {
    setLocal(value);
    clearError('local');
  }

  function changeObservacao(value: string) {
    setObservacao(value);
    clearError('observacao');
  }

  function pickProfessor(nomeProfessor: string) {
    setResponsavel(nomeProfessor);
    clearError('responsavel');
  }

  function toggleDia(diaId: number) {
    setDias((prev) => {
      const next = prev.includes(diaId)
        ? prev.filter((item) => item !== diaId)
        : [...prev, diaId];
      return next.sort((a, b) => a - b);
    });
    setErrosDias(undefined);
    clearError('geral');
  }

  function updateHorarioInicio(key: number, value: string) {
    setHorarios((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const fimAtual = parseHora(row.fim);
        const novoInicio = parseHora(value);
        const fimRow =
          fimAtual === null || novoInicio === null || fimAtual <= novoInicio
            ? sugerirFim(value)
            : row.fim;
        return { ...row, inicio: value, fim: fimRow };
      }),
    );
    setErrosHorarios((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    clearError('geral');
  }

  function updateHorarioFim(key: number, value: string) {
    setHorarios((prev) =>
      prev.map((row) => (row.key === key ? { ...row, fim: value } : row)),
    );
    setErrosHorarios((prev) => {
      const atual = prev[key];
      if (!atual?.fim) return prev;
      const next = { ...prev };
      const restante = { ...atual };
      delete restante.fim;
      if (Object.keys(restante).length) next[key] = restante;
      else delete next[key];
      return next;
    });
    clearError('geral');
  }

  function addHorario() {
    if (horarios.length >= AGENDA_SLOTS) return;
    setHorarios((prev) => {
      const ultimo = prev[prev.length - 1];
      const fimUltimo = ultimo ? parseHora(ultimo.fim) : null;
      const inicioNovo =
        ultimo && fimUltimo !== null && fimUltimo < AGENDA_END_MIN ? ultimo.fim : '07:30';
      const key = proximaChaveHorario.current;
      proximaChaveHorario.current += 1;
      return [...prev, { key, inicio: inicioNovo, fim: sugerirFim(inicioNovo) }];
    });
    clearError('geral');
  }

  function removeHorario(key: number) {
    setHorarios((prev) =>
      prev.length <= 1 ? prev : prev.filter((row) => row.key !== key),
    );
    setErrosHorarios((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    clearError('geral');
  }

  function toggleCombo(chave: string) {
    setExcluidos((prev) => {
      const next = new Set(prev);
      if (next.has(chave)) next.delete(chave);
      else next.add(chave);
      return next;
    });
    clearError('geral');
  }

  function restaurarPrevia() {
    setExcluidos(new Set());
    clearError('geral');
  }

  const validacao = useMemo(() => validarDiasEHorarios(dias, horarios), [dias, horarios]);
  const temErroSelecao =
    !!validacao.dias || !!validacao.horarios || Object.keys(validacao.porHorario).length > 0;
  const combinacoes = useMemo(
    () => (temErroSelecao ? [] : combinarDiasHorarios(dias, horarios)),
    [dias, horarios, temErroSelecao],
  );
  const incluidas = useMemo(
    () => combinacoes.filter((combo) => !excluidos.has(chaveDiaHorario(combo))),
    [combinacoes, excluidos],
  );
  const excluidasAtuais = combinacoes.length - incluidas.length;

  const disciplinas = useMemo(() => {
    const map = new Map<string, { cod: string; nome: string; sem: number | null }>();
    for (const [key, disc] of Object.entries(ctx.curriculo)) {
      const code = key.toUpperCase();
      map.set(code, { cod: code, nome: disc.nome, sem: disc.sem });
    }
    for (const [key, disc] of Object.entries(ctx.eletivas)) {
      const code = key.toUpperCase();
      if (!map.has(code)) map.set(code, { cod: code, nome: disc.nome, sem: disc.sem });
    }
    return [...map.values()].sort(
      (a, b) => (a.sem ?? 999) - (b.sem ?? 999) || a.cod.localeCompare(b.cod),
    );
  }, [ctx.curriculo, ctx.eletivas]);

  const codForaDoCurriculo = !!cod && !disciplinas.some((disc) => disc.cod === cod);

  function changeDisciplina(value: string) {
    const next = value.trim().toUpperCase();
    setCod(next);
    clearError('cod');
    const disc = disciplinas.find((item) => item.cod === next);
    if (disc) {
      setNome(disc.nome);
      clearError('nome');
    }
  }

  const guide = tipo === 'disciplina' && cod ? ctx.guia[cod] : undefined;
  const guideProfs = useMemo(
    () => [...(guide?.professores ?? [])].sort((a, b) => b.nota - a.nota),
    [guide],
  );

  const initialId = initial?.id ?? '__novo_bloco__';
  const conflitos = useMemo(() => {
    if (!editing) return [];
    const ini = parseHora(inicio);
    const end = parseHora(fim);
    if (ini === null || end === null || end <= ini) return [];
    const temp: BlocoAgenda = {
      id: initialId,
      tipo,
      dia,
      inicio,
      fim,
      nome: nome.trim() || 'Novo bloco',
    };
    return agenda.filter((other) => conflita(temp, other));
  }, [editing, agenda, dia, fim, initialId, inicio, nome, tipo]);

  const conflitosNovos = useMemo<{
    externos: ConflitoExterno[];
    internos: [DiaHorarioCombinado, DiaHorarioCombinado][];
  }>(() => {
    if (editing || !incluidas.length) return { externos: [], internos: [] };
    const nomeTemp = nome.trim() || 'Novo bloco';
    const temps: BlocoAgenda[] = incluidas.map((combo, index) => ({
      id: `__novo_${index}__`,
      tipo,
      dia: combo.dia,
      inicio: combo.inicio,
      fim: combo.fim,
      nome: nomeTemp,
    }));
    const externos: ConflitoExterno[] = [];
    for (let i = 0; i < temps.length; i += 1) {
      for (const outro of agenda) {
        if (conflita(temps[i], outro)) externos.push({ combo: incluidas[i], outro });
      }
    }
    const internos: [DiaHorarioCombinado, DiaHorarioCombinado][] = [];
    for (let i = 0; i < temps.length; i += 1) {
      for (let j = i + 1; j < temps.length; j += 1) {
        if (conflita(temps[i], temps[j])) internos.push([incluidas[i], incluidas[j]]);
      }
    }
    return { externos, internos };
  }, [editing, incluidas, tipo, nome, agenda]);

  const conflitosExternosTexto = useMemo(() => {
    if (editing || !conflitosNovos.externos.length) return '';
    const exemplos = conflitosNovos.externos.slice(0, 4).map(({ combo, outro }) =>
      incluidas.length === 1
        ? `${rotuloDiaHora(outro.dia, outro.inicio, outro.fim)}: ${outro.nome}`
        : `${rotuloCombo(combo)} × ${rotuloDiaHora(outro.dia, outro.inicio, outro.fim)}: ${
            outro.nome
          }`,
    );
    const restantes = conflitosNovos.externos.length - exemplos.length;
    const prefixo = incluidas.length === 1 ? 'Conflita com' : 'Conflitos:';
    return `${prefixo} ${exemplos.join('; ')}${restantes > 0 ? `; e mais ${restantes}` : ''}.`;
  }, [editing, conflitosNovos, incluidas.length]);

  const conflitosInternosTexto = useMemo(() => {
    if (editing || !conflitosNovos.internos.length) return '';
    const exemplos = conflitosNovos.internos
      .slice(0, 4)
      .map(([a, b]) => `${rotuloCombo(a)} × ${rotuloCombo(b)}`);
    const restantes = conflitosNovos.internos.length - exemplos.length;
    return `Os novos blocos se sobrepõem: ${exemplos.join('; ')}${
      restantes > 0 ? `; e mais ${restantes}` : ''
    }.`;
  }, [editing, conflitosNovos]);

  const limiteExcedido =
    !editing && incluidas.length > 0 && agenda.length + incluidas.length > MAX_AGENDA_BLOCOS;
  const vagasRestantes = Math.max(0, MAX_AGENDA_BLOCOS - agenda.length);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing && initial) {
      const input: BlocoAgendaInput = {
        tipo,
        dia,
        inicio,
        fim,
        nome,
        cod,
        responsavel,
        local,
        observacao,
      };
      const nextErrors = validarBloco(input);
      if (Object.keys(nextErrors).length) {
        setErrors(nextErrors);
        return;
      }
      const id = initial.id;
      if (!AGENDA_ID_PATTERN.test(id)) {
        setErrors({ tipo: 'Não foi possível gerar um identificador para o bloco.' });
        return;
      }
      onSave(normalizarBloco(input, id));
      onClose();
      return;
    }

    const baseInput = { tipo, nome, cod, responsavel, local, observacao };
    const baseErrors = validarBloco({
      ...baseInput,
      dia: 1,
      inicio: '07:30',
      fim: '08:30',
    });
    const nextErrors: BlocoAgendaErrors = {};
    for (const field of [
      'tipo',
      'nome',
      'cod',
      'responsavel',
      'local',
      'observacao',
    ] as const) {
      if (baseErrors[field]) nextErrors[field] = baseErrors[field];
    }
    const porChave: Record<number, HorarioErrors> = {};
    horarios.forEach((row, index) => {
      const rowErrors = validacao.porHorario[index];
      if (rowErrors) porChave[row.key] = rowErrors;
    });
    setErrosDias(validacao.dias);
    setErrosHorarios(porChave);

    const temErroHorarios = !!validacao.horarios || Object.keys(porChave).length > 0;
    if (Object.keys(nextErrors).length || validacao.dias || temErroHorarios) {
      setErrors(nextErrors);
      return;
    }
    if (!incluidas.length) {
      setErrors({ ...nextErrors, geral: 'Selecione ao menos um bloco na prévia para inserir.' });
      return;
    }
    if (agenda.length + incluidas.length > MAX_AGENDA_BLOCOS) {
      setErrors({
        ...nextErrors,
        geral: `Limite de ${MAX_AGENDA_BLOCOS} blocos na agenda: remova dias/horários ou blocos da prévia.`,
      });
      return;
    }
    setErrors(nextErrors);
    onSaveMany(montarBlocosAgenda(baseInput, incluidas));
    onClose();
  }

  function handleRemove() {
    if (!initial) return;
    if (!window.confirm(`Remover "${initial.nome}" da agenda?`)) return;
    onRemove(initial.id);
    onClose();
  }

  function openDiscipline() {
    if (!cod) return;
    onClose();
    onOpenDiscipline(cod);
  }

  const titulo = editing ? 'Editar bloco da agenda' : 'Adicionar bloco à agenda';
  const diaLabel = AGENDA_DIAS.find((item) => item.id === dia)?.label ?? '';
  const temErrosFormulario =
    Object.keys(errors).length > 0 || !!errosDias || Object.keys(errosHorarios).length > 0;

  let modalSub: string;
  if (editing) {
    modalSub = `${diaLabel} · ${inicio}–${fim}`;
  } else if (!combinacoes.length) {
    modalSub = 'Selecione dias e horários';
  } else if (combinacoes.length === 1) {
    modalSub = `${rotuloCombo(combinacoes[0])}${
      excluidasAtuais ? ' · excluído da prévia' : ''
    }`;
  } else {
    modalSub = `${dias.length} dia${dias.length === 1 ? '' : 's'} · ${horarios.length} horário${
      horarios.length === 1 ? '' : 's'
    } · ${incluidas.length} bloco${incluidas.length === 1 ? '' : 's'}`;
  }

  const submitLabel = editing
    ? 'Salvar alterações'
    : incluidas.length > 1
      ? `Adicionar ${incluidas.length} blocos`
      : incluidas.length === 1
        ? 'Adicionar bloco'
        : 'Adicionar blocos';

  const fimOptions = opcoesFim(inicio);

  return {
    editing,
    tipo,
    changeTipo,
    dia,
    inicio,
    fim,
    fimOptions,
    changeDia,
    changeInicio,
    changeFim,
    dias,
    horarios,
    errosDias,
    errosHorarios,
    toggleDia,
    updateHorarioInicio,
    updateHorarioFim,
    addHorario,
    removeHorario,
    cod,
    disciplinas,
    codForaDoCurriculo,
    changeDisciplina,
    guide,
    guideProfs,
    openDiscipline,
    nome,
    responsavel,
    local,
    observacao,
    changeNome,
    changeResponsavel,
    changeLocal,
    changeObservacao,
    pickProfessor,
    errors,
    combinacoes,
    incluidas,
    excluidos,
    excluidasAtuais,
    toggleCombo,
    restaurarPrevia,
    limiteExcedido,
    vagasRestantes,
    conflitos,
    conflitosExternosTexto,
    conflitosInternosTexto,
    titulo,
    modalSub,
    submitLabel,
    temErrosFormulario,
    handleSubmit,
    handleRemove,
  };
}

export type AgendaBlockForm = ReturnType<typeof useAgendaBlockForm>;
