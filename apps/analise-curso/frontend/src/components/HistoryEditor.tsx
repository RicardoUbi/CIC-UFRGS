import { useState, type FormEvent } from 'react';
import { Box, Button, NativeSelect, Text, TextInput } from '@mantine/core';
import { Plus } from 'lucide-react';
import type { Conceito, HistoricoEntry, Status } from '../api/types';
import {
  CONCEITO_OPTIONS,
  STATUS_OPTIONS,
} from '../domain/history';
import { isValidSem } from '../domain/semester';

const STATUS_LABELS: Record<Status, string> = {
  aprovada: 'Aprovada',
  liberada: 'Crédito liberado',
  matriculada: 'Cursando',
  reprovada: 'Reprovada',
};

const CONCEITO_DATA = CONCEITO_OPTIONS.map((option) => ({
  value: option,
  label: option === '-' ? '—' : option,
}));

const STATUS_DATA = STATUS_OPTIONS.map((option) => ({
  value: option,
  label: STATUS_LABELS[option],
}));

const SEM_ERROR = 'Semestre inválido. Use AAAA/1 ou AAAA/2.';

export interface HistoryInput {
  sem: string;
  conceito: Conceito;
  status: Status;
}

export type HistoryPatch = Partial<Pick<HistoricoEntry, 'sem' | 'conceito' | 'status'>>;

interface HistoryRowProps {
  index: number;
  entry: HistoricoEntry;
  onUpdate: (index: number, patch: HistoryPatch) => void;
  onRemove: (index: number) => void;
}

function HistoryRow({ index, entry, onUpdate, onRemove }: HistoryRowProps) {
  const [sem, setSem] = useState(entry.sem);
  const [semError, setSemError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  function handleSemChange(value: string) {
    setSem(value);
    if (!isValidSem(value)) {
      setSemError(SEM_ERROR);
      return;
    }
    setSemError(null);
    if (value.trim() !== entry.sem) {
      onUpdate(index, { sem: value.trim() });
    }
  }

  return (
    <Box component="div" className="history-item">
      <Box className="history-row">
        <TextInput
          classNames={{ input: 'sem-input' }}
          type="text"
          value={sem}
          maxLength={7}
          inputMode="numeric"
          placeholder="2026/1"
          aria-label={`Semestre do registro ${index + 1}`}
          aria-invalid={semError ? true : undefined}
          onChange={(event) => handleSemChange(event.currentTarget.value)}
        />
        <NativeSelect
          value={entry.conceito}
          data={CONCEITO_DATA}
          aria-label={`Conceito do registro ${index + 1}`}
          onChange={(event) => onUpdate(index, { conceito: event.currentTarget.value as Conceito })}
        />
        <NativeSelect
          value={entry.status}
          data={STATUS_DATA}
          aria-label={`Status do registro ${index + 1}`}
          onChange={(event) => onUpdate(index, { status: event.currentTarget.value as Status })}
        />
        {confirming ? (
          <Box component="span" className="backup-actions">
            <Button
              type="button"
              className="btn-mini danger"
              variant="subtle"
              onClick={() => onRemove(index)}
            >
              Confirmar
            </Button>
            <Button
              type="button"
              className="btn-mini"
              variant="subtle"
              onClick={() => setConfirming(false)}
            >
              Cancelar
            </Button>
          </Box>
        ) : (
          <Button
            type="button"
            className="btn-mini danger"
            variant="subtle"
            onClick={() => setConfirming(true)}
          >
            Remover
          </Button>
        )}
      </Box>
      {semError ? (
        <Text component="div" className="inline-error" role="alert">
          {semError}
        </Text>
      ) : null}
    </Box>
  );
}

interface HistoryAddFormProps {
  currentSem: string;
  onAdd: (input: HistoryInput) => void;
}

function HistoryAddForm({ currentSem, onAdd }: HistoryAddFormProps) {
  const [sem, setSem] = useState(currentSem);
  const [conceito, setConceito] = useState<Conceito>('-');
  const [status, setStatus] = useState<Status>('matriculada');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = sem.trim();
    if (!isValidSem(trimmed)) {
      setError(SEM_ERROR);
      return;
    }
    setError(null);
    onAdd({ sem: trimmed, conceito, status });
    setConceito('-');
  }

  return (
    <Box component="form" className="history-add" onSubmit={handleSubmit} noValidate>
      <TextInput
        classNames={{ input: 'sem-input' }}
        type="text"
        value={sem}
        maxLength={7}
        placeholder="2026/1"
        aria-label="Semestre do novo registro"
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          setSem(event.currentTarget.value);
          if (error) setError(null);
        }}
      />
      <NativeSelect
        value={conceito}
        data={CONCEITO_DATA}
        aria-label="Conceito do novo registro"
        onChange={(event) => setConceito(event.currentTarget.value as Conceito)}
      />
      <NativeSelect
        value={status}
        data={STATUS_DATA}
        aria-label="Status do novo registro"
        onChange={(event) => setStatus(event.currentTarget.value as Status)}
      />
      <Button
        className="btn-mini primary"
        type="submit"
        variant="subtle"
        leftSection={<Plus size={12} aria-hidden="true" />}
      >
        Adicionar
      </Button>
      {error ? (
        <Text component="div" className="inline-error history-add-error" role="alert">
          {error}
        </Text>
      ) : null}
    </Box>
  );
}

interface HistoryEditorProps {
  entries: { entry: HistoricoEntry; index: number }[];
  currentSem: string;
  onAdd: (input: HistoryInput) => void;
  onUpdate: (index: number, patch: HistoryPatch) => void;
  onRemove: (index: number) => void;
}

export function HistoryEditor({
  entries,
  currentSem,
  onAdd,
  onUpdate,
  onRemove,
}: HistoryEditorProps) {
  return (
    <Box component="div" className="history-editor">
      {entries.length ? (
        entries.map(({ entry, index }) => (
          <HistoryRow
            key={`${index}-${entry.sem}-${entry.conceito}-${entry.status}`}
            index={index}
            entry={entry}
            onUpdate={onUpdate}
            onRemove={onRemove}
          />
        ))
      ) : (
        <Text component="div" className="history-note">
          Nenhum registro no histórico para esta disciplina.
        </Text>
      )}

      <HistoryAddForm currentSem={currentSem} onAdd={onAdd} />

      <Text component="div" className="history-note">
        <strong>aprovada</strong> e <strong>liberada</strong> contam como créditos aprovados e
        desbloqueiam pré-requisitos; <strong>liberada</strong> aparece como “Crédito liberado”
        (disciplina concluída).{' '}
        <strong>matriculada</strong> aparece como cursando e não desbloqueia. As alterações são
        enviadas no backup automático (a cada 5 minutos) ou em “Backup agora”.
      </Text>
    </Box>
  );
}
