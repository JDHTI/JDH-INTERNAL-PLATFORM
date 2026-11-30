"use client";

import { useId, useState } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogError, DialogFooter } from "@/shared/components/ui/dialog";
import { Field, Textarea } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { errorMessage } from "@/shared/lib/api-client";

import type { QuizInput, StepAdmin } from "../types/training.types";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;
const DEFAULT_PASSING_SCORE = 80;

interface DraftQuestion {
  key: number;
  text: string;
  options: string[];
  correct: number | null;
}

const blankQuestion = (key: number): DraftQuestion => ({ key, text: "", options: ["", ""], correct: null });

/**
 * The step's quiz: multiple choice, one right option per question, and the
 * score needed to pass. Saving replaces the whole quiz; the attempts already
 * made stay in the record with the score they got.
 */
export default function QuizDialog({
  open,
  onOpenChange,
  step,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  step: StepAdmin | null;
  onSubmit: (input: QuizInput) => Promise<unknown>;
  isPending: boolean;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !isPending && onOpenChange(next)}
      title={step ? `Evaluación: ${step.title}` : "Evaluación"}
      description="Se abre cuando la persona confirma la lectura. La plataforma califica y guarda cada intento; la respuesta correcta nunca se le muestra."
      isForm
      wide
    >
      {open && step && (
        <QuizForm key={step.id} step={step} onSubmit={onSubmit} onCancel={() => onOpenChange(false)} isPending={isPending} />
      )}
    </Dialog>
  );
}

function QuizForm({
  step,
  onSubmit,
  onCancel,
  isPending,
}: {
  step: StepAdmin;
  onSubmit: (input: QuizInput) => Promise<unknown>;
  onCancel: () => void;
  isPending: boolean;
}) {
  const id = useId();
  const hasQuiz = step.passing_score !== null;
  const [score, setScore] = useState(String(step.passing_score ?? DEFAULT_PASSING_SCORE));
  const [questions, setQuestions] = useState<DraftQuestion[]>(() =>
    step.questions.length > 0
      ? step.questions.map((question, index) => ({
          key: index,
          text: question.text,
          options: question.options,
          correct: question.correct_index,
        }))
      : [blankQuestion(0)]
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const nextKey = () => Math.max(-1, ...questions.map((question) => question.key)) + 1;
  const patch = (key: number, change: Partial<DraftQuestion>) =>
    setQuestions((current) => current.map((question) => (question.key === key ? { ...question, ...change } : question)));
  const setOption = (question: DraftQuestion, index: number, text: string) =>
    patch(question.key, { options: question.options.map((option, at) => (at === index ? text : option)) });
  const removeOption = (question: DraftQuestion, index: number) =>
    patch(question.key, {
      options: question.options.filter((_, at) => at !== index),
      correct: question.correct === index ? null : question.correct !== null && question.correct > index ? question.correct - 1 : question.correct,
    });

  const send = async (input: QuizInput) => {
    setFormError(null);
    try {
      await onSubmit(input);
    } catch (failure) {
      setFormError(errorMessage(failure as Error));
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    const passing = Number(score);
    if (!Number.isInteger(passing) || passing < 1 || passing > 100) found.score = "Escribe un número entero de 1 a 100.";
    questions.forEach((question, index) => {
      const filled = question.options.filter((option) => option.trim());
      if (!question.text.trim()) found[`q-${question.key}`] = `Escribe la pregunta ${index + 1}.`;
      else if (filled.length < MIN_OPTIONS || filled.length !== question.options.length)
        found[`q-${question.key}`] = `Completa las opciones de la pregunta ${index + 1} o quita las vacías.`;
      else if (question.correct === null) found[`q-${question.key}`] = `Marca la opción correcta de la pregunta ${index + 1}.`;
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    void send({
      passing_score: passing,
      questions: questions.map((question) => ({
        text: question.text.trim(),
        options: question.options.map((option) => option.trim()),
        correct_index: question.correct as number,
      })),
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <fieldset disabled={isPending} className="min-w-0 space-y-5">
        <Field label="Puntaje para aprobar (%)" htmlFor={`${id}-score`} error={errors.score} hint="Porcentaje de respuestas correctas.">
          <Input
            id={`${id}-score`}
            inputMode="numeric"
            value={score}
            onChange={(event) => setScore(event.target.value)}
            aria-invalid={errors.score ? true : undefined}
            aria-describedby={errors.score ? `${id}-score-error` : `${id}-score-hint`}
            className="w-24 tabular-nums max-md:h-11"
          />
        </Field>

        <ol className="space-y-4">
          {questions.map((question, index) => {
            const error = errors[`q-${question.key}`];
            const questionId = `${id}-q${question.key}`;
            return (
              <li key={question.key} className="space-y-3 rounded-md border border-border p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <Field label={`Pregunta ${index + 1}`} htmlFor={questionId}>
                      <Textarea
                        id={questionId}
                        rows={2}
                        maxLength={500}
                        value={question.text}
                        onChange={(event) => patch(question.key, { text: event.target.value })}
                        aria-invalid={error ? true : undefined}
                      />
                    </Field>
                  </div>
                  {questions.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setQuestions((current) => current.filter((item) => item.key !== question.key))}
                      aria-label={`Quitar la pregunta ${index + 1}`}
                      className="mt-6 max-md:size-11"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  )}
                </div>

                <fieldset className="min-w-0 space-y-2">
                  <legend className="mb-1 text-[13px] font-medium">Opciones (marca la correcta)</legend>
                  {question.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`${questionId}-correct`}
                        checked={question.correct === optionIndex}
                        onChange={() => patch(question.key, { correct: optionIndex })}
                        aria-label={`La opción ${optionIndex + 1} es la correcta`}
                        className="size-4 shrink-0 accent-primary"
                      />
                      <Input
                        value={option}
                        maxLength={300}
                        onChange={(event) => setOption(question, optionIndex, event.target.value)}
                        aria-label={`Opción ${optionIndex + 1} de la pregunta ${index + 1}`}
                        className="max-md:h-11"
                      />
                      {question.options.length > MIN_OPTIONS && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => removeOption(question, optionIndex)}
                          aria-label={`Quitar la opción ${optionIndex + 1} de la pregunta ${index + 1}`}
                          className="max-md:size-11"
                        >
                          <X aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  ))}
                  {question.options.length < MAX_OPTIONS && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => patch(question.key, { options: [...question.options, ""] })}
                      className="max-md:h-11"
                    >
                      <Plus aria-hidden="true" /> Agregar opción
                    </Button>
                  )}
                </fieldset>
                {error && <p className="text-[13px] text-danger">{error}</p>}
              </li>
            );
          })}
        </ol>

        <Button variant="outline" onClick={() => setQuestions((current) => [...current, blankQuestion(nextKey())])} className="max-md:h-11">
          <Plus aria-hidden="true" /> Agregar pregunta
        </Button>
      </fieldset>

      <DialogError message={formError} />
      <DialogFooter>
        {hasQuiz && (
          <Button
            variant="danger"
            onClick={() => void send({ passing_score: null, questions: [] })}
            disabled={isPending}
            className="max-md:h-11 sm:mr-auto"
          >
            Quitar evaluación
          </Button>
        )}
        <Button variant="outline" onClick={onCancel} disabled={isPending} className="max-md:h-11">
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending} className="max-md:h-11">
          {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Guardar evaluación
        </Button>
      </DialogFooter>
    </form>
  );
}
