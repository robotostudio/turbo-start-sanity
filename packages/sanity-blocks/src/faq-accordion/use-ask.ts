"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { ChangeEvent, RefObject, SubmitEvent } from "react";

import { askQuestion } from "./ask-api";

const ASK_MIN_LENGTH = 3;

export const ASK_MAX_LENGTH = 500;

/** The question sent last and its streamed answer. */
function useAskStream() {
  const abortRef = useRef<AbortController | null>(null);
  // Stops the request, and the billed stream behind it, when the row unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [isAsking, startAsking] = useTransition();

  const send = (text: string) => {
    const controller = new AbortController();
    abortRef.current = controller;
    // Reset outside the transition so streamed chunks append to "".
    setAnswer("");
    setError("");
    setAsked(text);
    startAsking(async () =>
      askQuestion(
        text,
        controller,
        (chunk) => setAnswer((current) => current + chunk),
        setError,
      ),
    );
  };

  const reset = () => {
    abortRef.current?.abort();
    setAsked("");
    setAnswer("");
    setError("");
  };

  return { answer, asked, error, isAsking, reset, send };
}

/** Everything the ask row's parts read. */
export interface AskState {
  answer: string;
  answerId: string;
  error: string;
  expanded: boolean;
  formRef: RefObject<HTMLFormElement | null>;
  handleChange: (event: ChangeEvent<HTMLInputElement>) => void;
  handleClear: () => void;
  handleSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  hasAnswer: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  isAsking: boolean;
  isNewQuestion: boolean;
  isToggle: boolean;
  question: string;
  trimmed: string;
}

/** What the typed question means against the one asked last. */
function askFlags(question: string, asked: string, open: boolean) {
  const trimmed = question.trim();
  const hasAnswer = Boolean(asked);
  const expanded = open && hasAnswer;

  const isNewQuestion =
    trimmed !== asked &&
    trimmed.length >= ASK_MIN_LENGTH &&
    trimmed.length <= ASK_MAX_LENGTH;

  const isToggle = hasAnswer && !isNewQuestion;

  return { expanded, hasAnswer, isNewQuestion, isToggle, trimmed };
}

/** The ask row's state: the typed question, the answer, and the handlers. */
export function useAsk(): AskState {
  const answerId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [question, setQuestion] = useState("");
  const [open, setOpen] = useState(false);
  const { answer, asked, error, isAsking, reset, send } = useAskStream();
  const flags = askFlags(question, asked, open);
  const { hasAnswer, isNewQuestion, trimmed } = flags;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) =>
    setQuestion(event.target.value);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isAsking) {
      return;
    }

    if (!isNewQuestion) {
      if (hasAnswer) {
        setOpen((current) => !current);
      }

      return;
    }

    send(trimmed);
    setOpen(true);
  };

  const handleClear = () => {
    reset();
    setQuestion("");
    setOpen(false);
    inputRef.current?.focus();
  };

  return {
    ...flags,
    answer,
    answerId,
    error,
    formRef,
    handleChange,
    handleClear,
    handleSubmit,
    inputRef,
    isAsking,
    question,
  };
}
