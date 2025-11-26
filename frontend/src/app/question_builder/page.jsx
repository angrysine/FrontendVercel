"use client";
import React, { useState } from "react";
import {
  Alert,
  Box,
  Container,
  Card,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Divider,
  Tooltip,
  Snackbar,
} from "@mui/material";
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  ContentCopy as ContentCopyIcon,
  DragIndicator as DragIndicatorIcon,
} from "@mui/icons-material";
import { useAppConfig } from "../providers/AppConfigProvider";

const joinUrlSegments = (base = "", route = "") => {
  if (!base && !route) return "";
  if (route?.startsWith("http")) {
    return route;
  }
  if (!base) {
    return route || "";
  }
  if (!route) {
    return base;
  }
  const cleanedBase = base.endsWith("/") ? base.slice(0, -1) : base;
  const cleanedRoute = route.startsWith("/") ? route.slice(1) : route;
  return `${cleanedBase}/${cleanedRoute}`;
};

const safeParse = (text) => {
  if (text === undefined || text === null) return "";
  const trimmed = text.trim();
  if (!trimmed) return "";
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed.replace(/^"|"$/g, "");
  }
};

const extractFormId = (payload) => {
  if (!payload) return null;
  if (typeof payload === "string") {
    const cleaned = payload.trim().replace(/^"|"$/g, "");
    return cleaned || null;
  }

  if (typeof payload === "object") {
    const candidates = [
      "formId",
      "_id",
      "id",
      "inserted_id",
      "insertedId",
      "$oid",
    ];

    for (const key of candidates) {
      const value = payload[key];
      if (typeof value === "string") {
        return value;
      }
      if (value && typeof value === "object") {
        const nested = extractFormId(value);
        if (nested) {
          return nested;
        }
      }
    }

    if (payload.data) {
      return extractFormId(payload.data);
    }
  }

  return null;
};

/**
 * A simple form builder component modeled after the provided mockup.
 *
 * This component uses Material‑UI (MUI) to render a form
 * where users can enter form metadata (title and description)
 * and add or manage questions.
 *
 * Each question can have a type (text, radio or checkbox).
 * For choice‑based questions (radio/checkbox), you can add multiple options.
 */
export default function Page() {
  const { values, setValue } = useAppConfig();
  const backendUrl = values.backendUrl ?? "";
  const createFormRoute = values.createFormRoute ?? "";
  const environmentLabel = values.environment ?? "local";
  const latestFormId = values.latestFormId ?? "";
  const createFormUrl = joinUrlSegments(backendUrl, createFormRoute);

  // State for form metadata
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastState, setToastState] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const typeLabels = {
    text: "Texto",
    radio: "Escolha única",
    checkbox: "Múltipla escolha",
  };

  const showToast = (message, severity = "info") => {
    setToastState({
      open: true,
      message,
      severity,
    });
  };

  const handleToastClose = (_, reason) => {
    if (reason === "clickaway") {
      return;
    }
    setToastState((prev) => ({ ...prev, open: false }));
  };

  // Helper to generate unique ids for questions and options
  const generateId = () => Math.random().toString(36).substr(2, 9);

  // Add a new empty question
  const addQuestion = () => {
    setQuestions([
      ...questions,
      {
        id: generateId(),
        question_text: "",
        type: "text",
        options: [],
      },
    ]);
  };

  // Duplicate an existing question by index
  const duplicateQuestion = (index) => {
    const q = questions[index];
    const copy = {
      ...q,
      id: generateId(),
      // shallow copy of options to avoid reusing object references
      options: q.options.map((o) => ({ ...o, id: generateId() })),
    };
    const newQuestions = [...questions];
    newQuestions.splice(index + 1, 0, copy);
    setQuestions(newQuestions);
  };

  // Remove a question by index
  const deleteQuestion = (index) => {
    const newQuestions = questions.filter((_, i) => i !== index);
    setQuestions(newQuestions);
  };

  // Update question text
  const updateQuestionText = (index, value) => {
    const newQuestions = [...questions];
    newQuestions[index].question_text = value;
    setQuestions(newQuestions);
  };

  // Update question type
  const updateQuestionType = (index, type) => {
    const newQuestions = [...questions];
    newQuestions[index].type = type;
    // When switching to a non‑choice type, clear options
    if (type === "text") {
      newQuestions[index].options = [];
    }
    setQuestions(newQuestions);
  };

  // Add an option to a question
  const addOption = (qIndex) => {
    const newQuestions = [...questions];
    newQuestions[qIndex].options.push({ id: generateId(), value: "" });
    setQuestions(newQuestions);
  };

  // Update an option's text
  const updateOption = (qIndex, optIndex, value) => {
    const newQuestions = [...questions];
    newQuestions[qIndex].options[optIndex].value = value;
    setQuestions(newQuestions);
  };

  // Delete an option from a question
  const deleteOption = (qIndex, optIndex) => {
    const newQuestions = [...questions];
    newQuestions[qIndex].options.splice(optIndex, 1);
    setQuestions(newQuestions);
  };

  // Determine validation warnings (e.g. radio/checkbox questions need at least 2 options)
  const validationWarnings = [];
  questions.forEach((q, i) => {
    if ((q.type === "radio" || q.type === "checkbox") && q.options.length < 2) {
      validationWarnings.push(
        `Pergunta ${i + 1} (${
          typeLabels[q.type] || q.type
        }) precisa de pelo menos 2 opções`
      );
    }
  });

  const buildQuestionsPayload = () =>
    questions.map((question) => {
      const sanitizedText = question.question_text.trim();
      const sanitizedOptions =
        question.type === "radio" || question.type === "checkbox"
          ? question.options
              .map((opt) => opt.value.trim())
              .filter((option) => option.length > 0)
          : [];

      return {
        question_text: sanitizedText,
        type: question.type,
        options: sanitizedOptions,
      };
    });

  const handleSave = async () => {
    if (!title.trim()) {
      showToast("Informe um título antes de salvar.", "error");
      return;
    }

    if (questions.length === 0) {
      showToast("Adicione pelo menos uma pergunta.", "error");
      return;
    }

    if (validationWarnings.length > 0) {
      showToast("Corrija os avisos antes de salvar o formulário.", "error");
      return;
    }

    const questionPayload = buildQuestionsPayload();
    const hasInvalidQuestion = questionPayload.some(
      (question) => !question.question_text
    );

    if (hasInvalidQuestion) {
      showToast("Cada pergunta precisa de um texto.", "error");
      return;
    }

    if (!createFormUrl) {
      showToast(
        "URL de criação de formulário não configurada. Atualize as variáveis do AppConfig.",
        "error"
      );
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      questions: questionPayload,
    };

    setIsSubmitting(true);
    try {
      const response = await fetch(createFormUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const responseBody = await response.text();
      if (!response.ok) {
        throw new Error(
          responseBody || "Falha ao criar o formulário. Tente novamente."
        );
      }
      console.log("Form creation response:", responseBody);
      const parsedBody = safeParse(responseBody);
      const newFormId = extractFormId(parsedBody);

      if (!newFormId) {
        showToast(
          "Formulário criado, mas não recebemos o ID no retorno.",
          "warning"
        );
        return;
      }

      setValue("latestFormId", newFormId);
      showToast("Formulário criado com sucesso!", "success");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro inesperado ao criar o formulário.";
      showToast(message, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#fff", py: 4 }}>
      <Container maxWidth="md">
        <Card sx={{ p: 4 }} elevation={4}>
          {/* Header with action buttons */}
          <Box
            display="flex"
            justifyContent="space-between"
            alignItems="center"
            mb={2}
          >
            <Box>
              <Typography variant="h6" fontWeight={600}>
                Construtor de Perguntas
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Ambiente: {environmentLabel}
              </Typography>
              {latestFormId && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                >
                  Último formulário criado: {latestFormId}
                </Typography>
              )}
            </Box>
            <Box display="flex" gap={1}>
              <Button variant="outlined">Pré-visualizar</Button>
              <Button variant="outlined" disabled={isSubmitting}>
                Salvar rascunho
              </Button>
              <Button
                variant="contained"
                color="primary"
                onClick={handleSave}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Salvando..." : "Salvar"}
              </Button>
            </Box>
          </Box>

          {/* Form Metadata section */}
          <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
            <Typography variant="subtitle1" fontWeight={600} mb={1}>
              Metadados do formulário
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
              Informe um título e uma descrição para o formulário. Isso ajuda os
              usuários a entender o contexto e o objetivo do formulário.
            </Typography>
            <Box mb={2}>
              <TextField
                fullWidth
                label="Título"
                placeholder="ex.: Triagem de urgência adulta"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Box>
            <Box>
              <TextField
                fullWidth
                label="Descrição"
                placeholder="Contexto breve sobre quando/como este formulário é usado"
                multiline
                minRows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Box>
          </Paper>

          {/* Questions section */}
          <Paper sx={{ p: 3, mb: 3 }} elevation={2}>
            <Box
              display="flex"
              justifyContent="space-between"
              alignItems="center"
              mb={2}
            >
              <Typography variant="subtitle1" fontWeight={600}>
                Perguntas
              </Typography>
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={addQuestion}
              >
                Adicionar pergunta
              </Button>
            </Box>
            <Divider sx={{ mb: 2 }} />
            {questions.length === 0 && (
              <Box
                textAlign="center"
                py={4}
                color="text.secondary"
                border="1px dashed"
                borderColor="divider"
              >
                <Typography>Nenhuma pergunta ainda.</Typography>
                <Button variant="outlined" sx={{ mt: 2 }} onClick={addQuestion}>
                  Adicione a primeira pergunta
                </Button>
              </Box>
            )}
            {questions.map((q, index) => (
              <Paper
                key={q.id}
                sx={{ p: 2, mb: 2, position: "relative" }}
                variant="outlined"
              >
                <Box display="flex" alignItems="center" mb={1}>
                  <DragIndicatorIcon sx={{ mr: 1, color: "text.disabled" }} />
                  <Typography fontWeight={600}>{`Q${index + 1}.`}</Typography>
                  <Typography ml={0.5}>
                    {q.question_text || "Pergunta sem título"}
                  </Typography>
                </Box>
                <Box mb={2}>
                  <TextField
                    fullWidth
                    label="Texto da pergunta"
                    value={q.question_text}
                    onChange={(e) => updateQuestionText(index, e.target.value)}
                  />
                </Box>
                <Box mb={2} width="50%">
                  <FormControl fullWidth>
                    <InputLabel id={`type-label-${q.id}`}>Tipo</InputLabel>
                    <Select
                      labelId={`type-label-${q.id}`}
                      label="Tipo"
                      value={q.type}
                      onChange={(e) =>
                        updateQuestionType(index, e.target.value)
                      }
                    >
                      <MenuItem value="text">Texto</MenuItem>
                      <MenuItem value="radio">Escolha única</MenuItem>
                      <MenuItem value="radio">Múltipla escolha</MenuItem>
                    </Select>
                  </FormControl>
                </Box>
                {q.type === "radio" && (
                  <Box mb={2}>
                    <Typography variant="body2" mb={1}>
                      Opções
                    </Typography>
                    {q.options.map((opt, optIndex) => (
                      <Box
                        key={opt.id}
                        display="flex"
                        alignItems="center"
                        mb={1}
                      >
                        <TextField
                          sx={{ flex: 1 }}
                          size="small"
                          value={opt.value}
                          onChange={(e) =>
                            updateOption(index, optIndex, e.target.value)
                          }
                        />
                        <IconButton
                          onClick={() => deleteOption(index, optIndex)}
                          size="small"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    ))}
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<AddIcon />}
                      onClick={() => addOption(index)}
                    >
                      Adicionar opção
                    </Button>
                  </Box>
                )}
                <Box display="flex" justifyContent="flex-end" gap={1}>
                  <Tooltip title="Duplicar">
                    <IconButton
                      onClick={() => duplicateQuestion(index)}
                      size="small"
                    >
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Excluir">
                    <IconButton
                      onClick={() => deleteQuestion(index)}
                      size="small"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Paper>
            ))}
          </Paper>

          {/* Validation summary */}
          {validationWarnings.length > 0 && (
            <Box
              sx={{
                p: 2,
                backgroundColor: "#ffa726",
                color: "common.white",
                borderRadius: 1,
              }}
            >
              {validationWarnings.map((msg, idx) => (
                <Typography key={idx} variant="body2">
                  {msg}
                </Typography>
              ))}
            </Box>
          )}
        </Card>
      </Container>
      <Snackbar
        open={toastState.open}
        autoHideDuration={4000}
        onClose={handleToastClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={handleToastClose}
          severity={toastState.severity}
          sx={{ width: "100%" }}
        >
          {toastState.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
