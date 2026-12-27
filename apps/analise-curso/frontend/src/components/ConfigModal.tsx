import { useState, type FormEvent } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  NativeSelect,
  Paper,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { X } from 'lucide-react';
import type { SemPer } from '../api/types';
import type { CurriculumCtx } from '../domain/curriculum';
import type { ConfigPatch } from '../domain/stateMutations';
import { AppModal } from './AppModal';

interface ConfigModalProps {
  ctx: CurriculumCtx;
  onClose: () => void;
  onSave: (patch: ConfigPatch) => void;
}

function parseIntStrict(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function ConfigModal({ ctx, onClose, onSave }: ConfigModalProps) {
  const { perfil, curso } = ctx;
  const [nome, setNome] = useState(perfil.nome);
  const [ano, setAno] = useState(String(perfil.semestreAtual.ano));
  const [per, setPer] = useState<string>(String(perfil.semestreAtual.per));
  const [cred, setCred] = useState(String(perfil.creditosPorSemestre));
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedNome = nome.trim();
    if (!trimmedNome) {
      setError('Informe o nome do aluno.');
      return;
    }
    if (trimmedNome.length > 120) {
      setError('O nome do aluno deve ter no máximo 120 caracteres.');
      return;
    }

    const anoNum = parseIntStrict(ano);
    if (anoNum === null || anoNum < 2000 || anoNum > 2100) {
      setError('O ano do semestre atual deve ser um inteiro entre 2000 e 2100.');
      return;
    }

    const perNum = per === '1' || per === '2' ? (Number(per) as SemPer) : null;
    if (perNum === null) {
      setError('O período do semestre atual deve ser 1 ou 2.');
      return;
    }

    const credNum = parseIntStrict(cred);
    if (credNum === null || credNum < 1 || credNum > 60) {
      setError('Créditos por semestre deve ser um inteiro entre 1 e 60.');
      return;
    }

    setError(null);
    onSave({
      nome: trimmedNome,
      semestreAtual: { ano: anoNum, per: perNum },
      creditosPorSemestre: credNum,
    });
  }

  return (
    <AppModal label="Configurações" onClose={onClose}>
      <Box className="modal-header">
        <Box>
          <Title order={3} className="modal-title">
            Perfil e configurações
          </Title>
          <Text component="div" className="modal-sub">
            {curso.nome} · {curso.universidade}
          </Text>
        </Box>
        <ActionIcon
          className="modal-close"
          variant="subtle"
          type="button"
          onClick={onClose}
          aria-label="Fechar"
        >
          <X size={18} aria-hidden="true" />
        </ActionIcon>
      </Box>

      <Paper component="div" className="config-course">
        <Box className="config-course-head">
          <Text component="span" className="config-section-title">
            Curso
          </Text>
          <Text component="span" className="config-course-tag">
            Definido pelo curso
          </Text>
        </Box>
        <Text component="div" className="config-course-name">
          {curso.nome} <span className="config-course-id">({curso.id})</span>
        </Text>
        <Text component="div" className="config-course-meta">
          {curso.universidade}
        </Text>
        <Box className="config-course-totals">
          <Text component="span" className="config-total">
            <strong>{curso.totais.obrig}</strong> créditos obrigatórios
          </Text>
          <Text component="span" className="config-total">
            <strong>{curso.totais.elet}</strong> créditos eletivos
          </Text>
          <Text component="span" className="config-total">
            <strong>{curso.totais.compl}</strong> créditos complementares
          </Text>
        </Box>
      </Paper>

      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Text component="div" className="config-section-title config-profile-title">
          Dados do aluno
        </Text>
        <Box className="form-row full">
          <Box className="form-field">
            <TextInput
              id="cfg-nome"
              label="Aluno"
              type="text"
              value={nome}
              maxLength={120}
              onChange={(event) => setNome(event.currentTarget.value)}
            />
          </Box>
        </Box>

        <Box className="form-row">
          <Box className="form-field">
            <TextInput
              id="cfg-ano"
              label="Semestre atual — Ano"
              type="number"
              inputMode="numeric"
              min={2000}
              max={2100}
              value={ano}
              onChange={(event) => setAno(event.currentTarget.value)}
            />
          </Box>
          <Box className="form-field">
            <NativeSelect
              id="cfg-per"
              label="Semestre atual — Período"
              value={per}
              data={[
                { value: '1', label: '1' },
                { value: '2', label: '2' },
              ]}
              onChange={(event) => setPer(event.currentTarget.value)}
            />
          </Box>
        </Box>

        <Box className="form-row full">
          <Box className="form-field">
            <TextInput
              id="cfg-cred"
              label="Créditos por semestre no plano"
              type="number"
              inputMode="numeric"
              min={1}
              max={60}
              value={cred}
              onChange={(event) => setCred(event.currentTarget.value)}
            />
            <Text component="span" className="form-hint">
              Usado como carga padrão do plano e na estimativa de formatura.
            </Text>
          </Box>
        </Box>

        {error ? (
          <Text component="div" className="inline-error" role="alert">
            {error}
          </Text>
        ) : null}

        <Box className="modal-actions">
          <Button className="btn" variant="default" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button className="btn primary" variant="filled" type="submit">
            Salvar
          </Button>
        </Box>
      </Box>
    </AppModal>
  );
}
