"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type {
  CasinoActorId,
  CasinoMode,
  CasinoSceneEvent,
  CasinoThrownProp,
} from "@/lib/three/casinoRoom";

interface SocialMessage {
  id: number;
  actorId: CasinoActorId;
  name: string;
  text: string;
}

interface SocialStamp {
  id: number;
  emoji: string;
  label: string;
  left: number;
  top: number;
  rotate: number;
}

const ACTOR_NAME: Record<CasinoActorId, string> = {
  self: "VOCÊ",
  maya: "MAYA",
  ruby: "RUBY",
  marlow: "MARLOW",
};

const QUICK_PHRASES = [
  "Pago pra ver.",
  "Mesa fria.",
  "Blefe fraco.",
  "Isso é cinema.",
  "A casa ouviu.",
  "A conta chegou.",
];

// Selos tipográficos, não emoji — a direção da casa é texto em caixa alta.
// O campo segue chamado `emoji` porque é o token que viaja no canal; renomear
// quebraria cliente antigo no meio de uma mão.
const EMOJIS = [
  { emoji: "EU SEI", label: "EU SEI" },
  { emoji: "NÃO AGUENTEI", label: "NÃO AGUENTEI" },
  { emoji: "QUE MÃO", label: "QUE MÃO" },
  { emoji: "PALMAS", label: "PALMAS" },
  { emoji: "MESA FRIA", label: "MESA FRIA" },
  { emoji: "BLEFE", label: "BLEFE" },
  { emoji: "PEGOU FOGO", label: "PEGOU FOGO" },
  { emoji: "DE OLHO", label: "DE OLHO" },
  { emoji: "RESPEITO", label: "RESPEITO" },
  { emoji: "BRINDE", label: "BRINDE" },
  { emoji: "LEVOU TUDO", label: "LEVOU TUDO" },
  { emoji: "DERRETI", label: "DERRETI" },
];

// O objeto arremessado é 3D de verdade; aqui só o nome dele aparece na UI.
const THROWN_PROPS: Array<{ prop: CasinoThrownProp; emoji: string; label: string }> = [
  { prop: "chip", emoji: "FICHA", label: "FICHA" },
  { prop: "card", emoji: "CARTA", label: "CARTA" },
  { prop: "dice", emoji: "DADO", label: "DADO" },
];

const TARGETS: CasinoActorId[] = ["ruby", "maya", "marlow"];
const BOT_LINES = [
  "Você fala demais pra quem ainda nem viu o river.",
  "A casa anota tudo.",
  "Bonita a coragem. Vamos ver as cartas.",
  "Isso não foi blefe. Foi pedido de socorro.",
  "Fichas no pano. Discurso depois.",
];

const CHAT_BURST = 4;
const CHAT_WINDOW_MS = 8_000;
const CHAT_COOLDOWN_MS = 12_000;
const REACTION_GAP_MS = 620;
const THROW_GAP_MS = 1_050;

export interface CasinoSocialController {
  sceneEvent: CasinoSceneEvent | null;
  messages: SocialMessage[];
  stamps: SocialStamp[];
  chatOpen: boolean;
  wheelOpen: boolean;
  pendingProp: CasinoThrownProp | null;
  cooldownLeft: number;
  chatText: string;
  setChatText: (value: string) => void;
  toggleChat: () => void;
  closeChat: () => void;
  toggleWheel: () => void;
  closeWheel: () => void;
  chooseProp: (prop: CasinoThrownProp | null) => void;
  sendChat: (text: string) => boolean;
  sendEmoji: (emoji: string, label: string) => void;
  throwAt: (targetId: CasinoActorId) => void;
}

export function useCasinoSocialRoom(mode: CasinoMode): CasinoSocialController {
  const [sceneEvent, setSceneEvent] = useState<CasinoSceneEvent | null>(null);
  const [messages, setMessages] = useState<SocialMessage[]>([
    { id: 1, actorId: "maya", name: "MAYA", text: "A mesa está aberta. Respeitem o pano." },
    { id: 2, actorId: "ruby", name: "RUBY", text: mode === "poker" ? "Quero ver quem sustenta o river." : mode === "lobby" ? "Puxa uma cadeira. A conversa já começou." : "A banca parece nervosa hoje." },
  ]);
  const [stamps, setStamps] = useState<SocialStamp[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [pendingProp, setPendingProp] = useState<CasinoThrownProp | null>(null);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [chatText, setChatText] = useState("");
  const eventIdRef = useRef(0);
  const messageIdRef = useRef(2);
  const stampIdRef = useRef(0);
  const sentTimesRef = useRef<number[]>([]);
  const cooldownUntilRef = useRef(0);
  const lastReactionRef = useRef(0);
  const lastThrowRef = useRef(0);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const later = useCallback((callback: () => void, delay: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      callback();
    }, delay);
    timersRef.current.add(timer);
  }, []);

  useEffect(() => () => {
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current.clear();
  }, []);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const interval = setInterval(() => {
      const left = Math.ceil((cooldownUntilRef.current - Date.now()) / 1_000);
      setCooldownLeft(Math.max(0, left));
    }, 250);
    return () => clearInterval(interval);
  }, [cooldownLeft]);

  const emit = useCallback((event: Omit<CasinoSceneEvent, "id">) => {
    setSceneEvent({ ...event, id: ++eventIdRef.current });
  }, []);

  const addStamp = useCallback((emoji: string, label: string) => {
    const id = ++stampIdRef.current;
    const slot = (id - 1) % 5;
    const stamp: SocialStamp = {
      id,
      emoji,
      label,
      left: [18, 68, 42, 76, 29][slot],
      top: [31, 25, 48, 52, 63][slot],
      rotate: [-5, 4, -2, 6, -4][slot],
    };
    setStamps((current) => [...current.slice(-4), stamp]);
    later(() => setStamps((current) => current.filter((item) => item.id !== id)), 1_750);
  }, [later]);

  const addMessage = useCallback((actorId: CasinoActorId, text: string) => {
    setMessages((current) => [...current.slice(-23), {
      id: ++messageIdRef.current,
      actorId,
      name: ACTOR_NAME[actorId],
      text,
    }]);
  }, []);

  const botReply = useCallback((seed: number) => {
    const actorId: CasinoActorId = seed % 2 === 0 ? "ruby" : "marlow";
    const text = BOT_LINES[seed % BOT_LINES.length];
    addMessage(actorId, text);
    emit({ kind: "chat", sourceId: actorId, value: text });
    later(() => emit({
      kind: "gesture",
      sourceId: actorId,
      value: seed % 3 === 0 ? "toast" : seed % 3 === 1 ? "tap" : "laugh",
    }), 180);
  }, [addMessage, emit, later]);

  const sendChat = useCallback((rawText: string): boolean => {
    const text = rawText.replace(/\s+/g, " ").trim().slice(0, 90);
    if (!text) return false;
    const now = Date.now();
    if (now < cooldownUntilRef.current) return false;
    const recent = sentTimesRef.current.filter((sentAt) => now - sentAt < CHAT_WINDOW_MS);
    if (recent.length >= CHAT_BURST) {
      cooldownUntilRef.current = now + CHAT_COOLDOWN_MS;
      sentTimesRef.current = [];
      setCooldownLeft(Math.ceil(CHAT_COOLDOWN_MS / 1_000));
      return false;
    }
    sentTimesRef.current = [...recent, now];
    addMessage("self", text);
    emit({ kind: "chat", sourceId: "self", value: text });
    setChatText("");
    later(() => botReply(messageIdRef.current), 780);
    return true;
  }, [addMessage, botReply, emit, later]);

  const sendEmoji = useCallback((emoji: string, label: string) => {
    const now = Date.now();
    if (now - lastReactionRef.current < REACTION_GAP_MS) return;
    lastReactionRef.current = now;
    emit({ kind: "emoji", sourceId: "self", value: emoji });
    addStamp(emoji, label);
    setWheelOpen(false);
    setPendingProp(null);
  }, [addStamp, emit]);

  const throwAt = useCallback((targetId: CasinoActorId) => {
    if (!pendingProp) return;
    const now = Date.now();
    if (now - lastThrowRef.current < THROW_GAP_MS) return;
    lastThrowRef.current = now;
    const prop = pendingProp;
    const descriptor = THROWN_PROPS.find((item) => item.prop === prop);
    emit({ kind: "throw", sourceId: "self", targetId, value: prop });
    addStamp(descriptor?.emoji ?? "FICHA", `→ ${ACTOR_NAME[targetId]}`);
    setPendingProp(null);
    setWheelOpen(false);
    later(() => {
      const reply = targetId === "maya" ? "Nem a casa aceita gorjeta desse jeito." : "Agora virou pessoal.";
      addMessage(targetId, reply);
      emit({ kind: "chat", sourceId: targetId, value: reply });
    }, 820);
    later(() => emit({
      kind: "throw",
      sourceId: targetId,
      targetId: "self",
      value: prop === "chip" ? "card" : "chip",
    }), 1_520);
  }, [addMessage, addStamp, emit, later, pendingProp]);

  return {
    sceneEvent,
    messages,
    stamps,
    chatOpen,
    wheelOpen,
    pendingProp,
    cooldownLeft,
    chatText,
    setChatText,
    toggleChat: () => setChatOpen((open) => !open),
    closeChat: () => setChatOpen(false),
    toggleWheel: () => {
      setWheelOpen((open) => !open);
      setPendingProp(null);
    },
    closeWheel: () => {
      setWheelOpen(false);
      setPendingProp(null);
    },
    chooseProp: setPendingProp,
    sendChat,
    sendEmoji,
    throwAt,
  };
}

/**
 * Chat ancorado no canto inferior direito, como um chat de verdade — não um
 * item de cabeçalho. Mesmo desenho do dock do salão d'A Mesa.
 */
export function CasinoChatButton({ social }: { social: CasinoSocialController }) {
  const unread = social.chatOpen ? 0 : Math.min(99, social.messages.length);
  return (
    <button
      type="button"
      className="chat-dock-toggle"
      onClick={social.toggleChat}
      aria-expanded={social.chatOpen}
      aria-label={social.chatOpen ? "Fechar chat da mesa" : "Abrir chat da mesa"}
      title="Chat da mesa"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.5 9.5 0 0 1-2.9-.5L4 21l1.4-3.9A8.2 8.2 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z" />
      </svg>
      {unread > 0 && <i>{unread > 9 ? "9+" : unread}</i>}
    </button>
  );
}

export function CasinoSocialHUD({ social }: { social: CasinoSocialController }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    social.sendChat(social.chatText);
  };

  return (
    <>
      <div className="casino-reaction-stamps" aria-live="polite">
        {social.stamps.map((stamp) => (
          <div
            key={stamp.id}
            className="casino-reaction-stamp"
            style={{ left: `${stamp.left}%`, top: `${stamp.top}%`, rotate: `${stamp.rotate}deg` }}
          >
            {/* Selo e legenda viraram a mesma palavra quando os emoji saíram —
                mostrar as duas seria repetir. Fica só o selo. */}
            <strong>{stamp.label || stamp.emoji}</strong>
          </div>
        ))}
      </div>

      <div className="casino-social-dock">
        {social.wheelOpen && (
          <section className="casino-reaction-wheel" aria-label="Reações da mesa">
            <header>
              <span>{social.pendingProp ? "ESCOLHA O ALVO" : "REAÇÕES DA MESA"}</span>
              <button type="button" onClick={social.closeWheel} aria-label="Fechar reações">×</button>
            </header>
            {!social.pendingProp ? (
              <>
                <div className="casino-emoji-grid">
                  {EMOJIS.map((item) => (
                    <button
                      type="button"
                      key={item.emoji}
                      onClick={() => social.sendEmoji(item.emoji, item.label)}
                      title={item.label}
                      aria-label={item.label}
                    >
                      {item.emoji}
                    </button>
                  ))}
                </div>
                <p>JOGAR NA MESA</p>
                <div className="casino-prop-grid">
                  {THROWN_PROPS.map((item) => (
                    <button type="button" key={item.prop} onClick={() => social.chooseProp(item.prop)}>
                      <span>{item.emoji}</span>{item.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="casino-target-grid">
                  {TARGETS.map((targetId) => (
                    <button type="button" key={targetId} onClick={() => social.throwAt(targetId)}>
                      {ACTOR_NAME[targetId]}
                    </button>
                  ))}
                </div>
                <button type="button" className="casino-wheel-back" onClick={() => social.chooseProp(null)}>← VOLTAR</button>
              </>
            )}
          </section>
        )}
        <button
          type="button"
          className={social.wheelOpen ? "casino-social-trigger is-active" : "casino-social-trigger"}
          onClick={social.toggleWheel}
          aria-label="Abrir reações e objetos"
          aria-expanded={social.wheelOpen}
        >
          ♣
        </button>
      </div>

      {social.chatOpen && (
        <section className="casino-chat-panel" aria-label="Chat da mesa">
          <header>
            <div>
              <span>LINHA PRIVADA · MESA 21</span>
              <strong>CONVERSA DA MESA</strong>
            </div>
            <button type="button" onClick={social.closeChat} aria-label="Fechar chat">×</button>
          </header>
          <div className="casino-chat-log" aria-live="polite">
            {social.messages.slice(-8).map((message) => (
              <div key={message.id} className={message.actorId === "self" ? "is-self" : ""}>
                <span>{message.name}</span>
                <p>{message.text}</p>
              </div>
            ))}
          </div>
          <div className="casino-quick-chat">
            {QUICK_PHRASES.map((phrase) => (
              <button
                type="button"
                key={phrase}
                onClick={() => social.sendChat(phrase)}
                disabled={social.cooldownLeft > 0}
              >
                {phrase}
              </button>
            ))}
          </div>
          <form onSubmit={submit}>
            <input
              value={social.chatText}
              onChange={(event) => social.setChatText(event.target.value)}
              maxLength={90}
              disabled={social.cooldownLeft > 0}
              placeholder={social.cooldownLeft > 0 ? `A casa pediu silêncio · ${social.cooldownLeft}s` : "fale sem mostrar a mão…"}
              aria-label="Mensagem do chat"
            />
            <button type="submit" disabled={!social.chatText.trim() || social.cooldownLeft > 0}>FALAR</button>
          </form>
          <footer>
            {social.cooldownLeft > 0
              ? `ANTISPAM ATIVO · ${social.cooldownLeft}s`
              : "mensagens rápidas e digitadas usam o mesmo limite"}
          </footer>
        </section>
      )}
    </>
  );
}
