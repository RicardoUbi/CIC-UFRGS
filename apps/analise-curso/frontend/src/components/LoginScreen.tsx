import { useState, type FormEvent } from 'react';
import { Box, Button, Paper, Stack, Text, TextInput } from '@mantine/core';
import { GraduationCap } from 'lucide-react';
import {
  isPasswordAlreadySetError,
  isPasswordNotSetError,
} from '../api/client';
import { describeError } from '../hooks/useCurriculumSync';
import { AppModal } from './AppModal';

type LoginStep = 'login' | 'setup';
type ErrorField = 'cartao' | 'password' | 'confirm' | 'form' | null;

interface LoginScreenProps {
  mode: 'page' | 'overlay';
  message?: string | null;
  profileHint?: string;
  onLogin: (cartao: string, password: string) => Promise<void>;
  onSetup: (cartao: string, password: string) => Promise<void>;
}

const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 100;

export function LoginScreen({
  mode,
  message,
  profileHint,
  onLogin,
  onSetup,
}: LoginScreenProps) {
  const [step, setStep] = useState<LoginStep>('login');
  const [cartao, setCartao] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<ErrorField>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function clearError() {
    if (error) {
      setError(null);
      setErrorField(null);
    }
  }

  function showError(message: string, field: ErrorField = 'form') {
    setError(message);
    setErrorField(field);
  }

  function backToLogin() {
    setStep('login');
    setPassword('');
    setConfirm('');
    setError(null);
    setErrorField(null);
    setInfo(null);
  }

  function startSetup() {
    setStep('setup');
    setPassword('');
    setConfirm('');
    setError(null);
    setErrorField(null);
    setInfo('Crie uma senha para este cartão. Ela será pedida nos próximos acessos.');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const rawCartao = cartao.trim();
    if (!rawCartao) {
      showError('Informe o cartão UFRGS.', 'cartao');
      return;
    }
    const digits = rawCartao.replace(/\D+/g, '');
    if (!/^\d{4,20}$/.test(digits)) {
      showError('Cartão UFRGS inválido. Informe apenas os números do cartão.', 'cartao');
      return;
    }

    if (step === 'login') {
      if (!password) {
        showError('Informe a senha.', 'password');
        return;
      }
      setBusy(true);
      setError(null);
      setErrorField(null);
      try {
        await onLogin(cartao, password);
        setPassword('');
      } catch (err) {
        if (isPasswordNotSetError(err)) {
          setStep('setup');
          setPassword('');
          setConfirm('');
          setError(null);
          setErrorField(null);
          setInfo('Primeiro acesso detectado. Crie uma senha para este cartão.');
        } else {
          showError(describeError(err));
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      showError(`A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`, 'password');
      return;
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      showError(`A senha deve ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`, 'password');
      return;
    }
    if (password !== confirm) {
      showError('As senhas não conferem.', 'confirm');
      return;
    }

    setBusy(true);
    setError(null);
    setErrorField(null);
    try {
      await onSetup(cartao, password);
      setPassword('');
      setConfirm('');
    } catch (err) {
      if (isPasswordAlreadySetError(err)) {
        setStep('login');
        setPassword('');
        setConfirm('');
        setInfo(null);
        showError('Este cartão já tem senha. Entre com sua senha.');
      } else {
        showError(describeError(err));
      }
    } finally {
      setBusy(false);
    }
  }

  const card = (
    <>
      <Box className="login-brand">
        <Box className="logo" aria-hidden="true">
          <GraduationCap size={22} />
        </Box>
        <Box>
          <Text component="div" className="login-title">
            Análise de Curso
          </Text>
          <Text component="div" className="login-sub">
            UFRGS · acesso por perfil
          </Text>
        </Box>
      </Box>

      {message ? (
        <Text component="div" className="login-error" role="status" mb={12}>
          {message}
        </Text>
      ) : null}

      {info ? (
        <Text component="div" className="login-info" role="status" mb={12} id="login-info">
          {info}
        </Text>
      ) : null}

      <Box component="form" onSubmit={handleSubmit} noValidate aria-busy={busy}>
        <Stack gap="sm">
          <TextInput
            id="login-card"
            type="text"
            name="cartao"
            label="Cartão UFRGS"
            autoComplete="username"
            autoFocus
            inputMode="numeric"
            placeholder="Digite o número do cartão"
            value={cartao}
            onChange={(event) => {
              setCartao(event.target.value);
              clearError();
            }}
            disabled={busy}
            aria-invalid={errorField === 'cartao' ? true : undefined}
            aria-describedby={error ? 'login-error' : undefined}
            size="md"
          />

          <TextInput
            id="login-password"
            type="password"
            name="password"
            label={step === 'login' ? 'Senha' : 'Nova senha'}
            autoComplete={step === 'login' ? 'current-password' : 'new-password'}
            placeholder={step === 'login' ? 'Digite sua senha' : 'Escolha uma senha'}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearError();
            }}
            disabled={busy}
            aria-invalid={errorField === 'password' ? true : undefined}
            aria-describedby={error ? 'login-error' : undefined}
            size="md"
          />

          {step === 'setup' ? (
            <TextInput
              id="login-password-confirm"
              type="password"
              name="password-confirm"
              label="Confirme a nova senha"
              autoComplete="new-password"
              placeholder="Digite a senha novamente"
              value={confirm}
              onChange={(event) => {
                setConfirm(event.target.value);
                clearError();
              }}
              disabled={busy}
              aria-invalid={errorField === 'confirm' ? true : undefined}
              aria-describedby={error ? 'login-error' : undefined}
              size="md"
            />
          ) : null}

          {error ? (
            <Text component="div" className="login-error" role="alert" id="login-error">
              {error}
            </Text>
          ) : null}

          <Button type="submit" fullWidth size="md" loading={busy}>
            {step === 'login'
              ? busy
                ? 'Entrando…'
                : 'Entrar'
              : busy
                ? 'Criando senha…'
                : 'Criar senha e entrar'}
          </Button>
          {step === 'setup' ? (
            <Button
              type="button"
              fullWidth
              size="md"
              variant="default"
              onClick={backToLogin}
              disabled={busy}
            >
              Voltar
            </Button>
          ) : (
            <Button
              type="button"
              fullWidth
              size="sm"
              variant="subtle"
              onClick={startSetup}
              disabled={busy}
            >
              Primeiro acesso? Criar senha
            </Button>
          )}
        </Stack>
      </Box>

      {step === 'login' ? (
        <Text component="p" className="login-hint">
          Entre com o número do cartão UFRGS e sua senha. No primeiro acesso, o app pede para você
          criar sua própria senha. Seus dados ficam salvos no servidor e são sincronizados
          automaticamente.
        </Text>
      ) : (
        <Text component="p" className="login-hint">
          A senha deve ter entre {MIN_PASSWORD_LENGTH} e {MAX_PASSWORD_LENGTH} caracteres. Ela não
          pode ser recuperada pelo app; se esquecer, peça ao responsável para redefinir.
        </Text>
      )}
      {profileHint ? (
        <Text component="p" className="login-hint">
          Para continuar com <strong>{profileHint}</strong>, entre com o cartão e a senha deste
          perfil. Ao entrar com outro perfil, alterações não sincronizadas deste perfil serão
          descartadas.
        </Text>
      ) : null}
    </>
  );

  if (mode === 'overlay') {
    return (
      <AppModal label="Entrar novamente" size={380} zIndex={260} onClose={() => {}}>
        {card}
      </AppModal>
    );
  }

  return (
    <Box className="login-screen">
      <Paper className="login-card">{card}</Paper>
    </Box>
  );
}
