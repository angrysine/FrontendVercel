"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Container,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  Grid,
  Card,
  CardContent,
  CardActions,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Snackbar,
  Chip,
  CircularProgress,
} from "@mui/material";
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  FilterList as FilterListIcon,
  FileUpload as ExportIcon,
  Visibility as VisibilityIcon,
  OpenInNew as OpenInNewIcon,
  InsertDriveFile as FormIcon,
  Phone as PhoneIcon,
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

const formatDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
};

const formatPhoneNumber = (value) => {
  if (!value) return "-";
  const digits = value.replace(/\D/g, "");
  if (digits.length < 10) {
    return value;
  }
  const country = digits.slice(0, digits.length - 11);
  const area = digits.slice(-11, -9);
  const first = digits.slice(-9, -4);
  const last = digits.slice(-4);
  return `+${country} (${area}) ${first}-${last}`;
};

const statusLabels = {
  awaiting_disclaimer: "Aguardando termo",
  awaiting_user_name: "Aguardando nome",
  awaiting_form_selection: "Aguardando seleção",
  in_progress: "Em andamento",
  completed: "Concluído",
  abandoned: "Abandonado",
};

const statusChipColor = {
  awaiting_disclaimer: "default",
  awaiting_user_name: "default",
  awaiting_form_selection: "info",
  in_progress: "warning",
  completed: "success",
  abandoned: "error",
};

/**
 * TriageSummariesScreen
 *
 * This component renders a dashboard for doctors to browse
 * PDF triage summaries. The layout follows the provided mockup:
 * a header with breadcrumb and actions, a search area with phone
 * number input and form version selector, and a grid of result cards
 * showing basic metadata with actions (view, download, open).
 *
 * Placeholder images are used for PDF thumbnails; adjust the
 * `results` array or hook up to your backend to feed real data.
 */
export default function Page() {
  const { values } = useAppConfig();
  const environmentLabel = values.environment ?? "local";
  const backendUrl = values.backendUrl ?? "";
  const summaryUrlPart1 = values.createFormRoute ?? "";
  const summaryUrlPart2 = values.getFileDownloadUrlRoute ?? "";
  const answersRoute = values.getAnswerSummariesRoute ?? "";
  const summariesUrl = useMemo(
    () => joinUrlSegments(backendUrl, answersRoute),
    [backendUrl, answersRoute]
  );

  const [cellphone, setCellphone] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [allResults, setAllResults] = useState([]);
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [toastState, setToastState] = useState({
    open: false,
    message: "",
    severity: "info",
  });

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

  const fetchSummaries = useCallback(async () => {
    if (!summariesUrl) {
      showToast(
        "URL de respostas não configurada. Atualize as variáveis do AppConfig.",
        "error"
      );
      return;
    }

    setIsLoading(true);
    try {
      console.log("Fetching summaries from:", summariesUrl);
      const headers = {
        "ngrok-skip-browser-warning": "true",
        "Content-Type": "application/json",
      };
      const response = await fetch(summariesUrl, { headers });
      // console.log("Response status:", response.status);
      // console.log("Response headers:", [...response.headers.entries()]);
      console.log("Response body:", await response.clone().text());
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Não foi possível carregar as respostas.");
      }
      const data = await response.json();
      const bundles = Array.isArray(data) ? data : [];
      setAllResults(bundles);
      setResults(bundles);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro inesperado ao carregar respostas.";
      showToast(message, "error");
      setAllResults([]);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, [summariesUrl]);

  useEffect(() => {
    fetchSummaries();
  }, [fetchSummaries]);

  const handleSearch = () => {
    const digits = cellphone.replace(/\D/g, "");
    const filtered = allResults.filter((bundle) => {
      const phone = bundle?.form_answer?.userCellphone || "";
      const status = bundle?.form_answer?.formStatus || "";
      const matchesPhone = digits ? phone.includes(digits) : true;
      const matchesStatus =
        statusFilter === "all" ? true : status === statusFilter;
      return matchesPhone && matchesStatus;
    });
    setResults(filtered);
  };

  const handleClear = () => {
    setCellphone("");
    setStatusFilter("all");
    setResults(allResults);
  };

  function returnFetchPdfCallback(summary) {
    return async () => {
      const formSummaryId = summary?.formAnswersId;
      if (!formSummaryId) {
        showToast("ID da resposta não encontrado para baixar o PDF.", "error");
        return;
      }
      console.log("Fetching PDF for summary ID:", formSummaryId);
      const requestUrl = joinUrlSegments(
        backendUrl,
        summaryUrlPart1 + formSummaryId + summaryUrlPart2
      );
      console.log("PDF request URL:", requestUrl);
      if (!requestUrl) {
        showToast("Não foi possível montar a URL para baixar o PDF.", "error");
        return;
      }

      try {
        const headers = {
          "ngrok-skip-browser-warning": "true",
          "Content-Type": "application/json",
        };
        const response = await fetch(requestUrl, { headers });
        const cloned = response.clone();
        const responseBody = await cloned.text();
        console.log("PDF request body:", responseBody);

        if (!response.ok) {
          throw new Error(responseBody || "Não foi possível carregar o PDF.");
        }

        const data = responseBody ? JSON.parse(responseBody) : {};
        const pdfUrl = data?.url;
        if (!pdfUrl) {
          showToast("Resposta não trouxe a URL do PDF.", "error");
          return;
        }
        window.open(pdfUrl, "_blank", "noopener,noreferrer");
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Erro inesperado ao carregar o PDF.";
        showToast(message, "error");
      }
    };
  }
  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#f5f5f5", py: 4 }}>
      <Container maxWidth="lg">
        {/* Top navigation bar */}
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="center"
          mb={3}
        >
          <Typography variant="subtitle2" color="text.secondary">
            Resumos · Visualizador de PDF
          </Typography>
          <Typography variant="h6" fontWeight={600} align="center">
            Resumos de Triagem (PDF)
          </Typography>
          <Box textAlign="right">
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
            >
              Ambiente: {environmentLabel}
            </Typography>
            <Box>
              <IconButton>
                <FilterListIcon />
              </IconButton>
              <IconButton>
                <ExportIcon />
              </IconButton>
            </Box>
          </Box>
        </Box>

        {/* Search area */}
        <Paper
          variant="outlined"
          sx={{ p: 3, mb: 4, borderRadius: 2, borderColor: "divider" }}
        >
          <Typography variant="subtitle1" fontWeight={600} mb={1}>
            Filtrar por telefone e status
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            mb={2}
            display="block"
          >
            Utilize filtros para localizar rapidamente respostas específicas ou
            revisar o status geral.
          </Typography>
          <Grid container spacing={2} alignItems="center" mb={2}>
            <Grid item xs={12} md={5} lg={4}>
              <Box
                display="flex"
                alignItems="center"
                sx={{
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1,
                  p: 1,
                }}
              >
                <PhoneIcon sx={{ mr: 1, color: "text.secondary" }} />
                <TextField
                  variant="standard"
                  fullWidth
                  placeholder="Telefone (11) 1234-5678"
                  value={cellphone}
                  onChange={(e) => setCellphone(e.target.value)}
                  InputProps={{ disableUnderline: true }}
                />
              </Box>
            </Grid>
            <Grid item xs={6} md={3} lg={3}>
              <Button
                variant="contained"
                startIcon={<SearchIcon />}
                fullWidth
                onClick={handleSearch}
                disabled={isLoading}
                sx={{
                  backgroundColor: "#81303c",
                  "&:hover": { backgroundColor: "#6d292f" },
                  textTransform: "none",
                }}
              >
                Buscar
              </Button>
            </Grid>
            <Grid item xs={6} md={2} lg={2}>
              <Button
                variant="outlined"
                startIcon={<ClearIcon />}
                fullWidth
                onClick={handleClear}
                disabled={isLoading}
                sx={{ textTransform: "none" }}
              >
                Limpar
              </Button>
            </Grid>
            <Grid item xs={12} md={4} lg={3}>
              <Box display="flex" alignItems="center">
                <FormIcon sx={{ mr: 0.5, color: "text.secondary" }} />
                <FormControl variant="standard" sx={{ minWidth: 160 }}>
                  <InputLabel shrink id="form-status-label">
                    Status da triagem
                  </InputLabel>
                  <Select
                    labelId="form-status-label"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    disableUnderline
                  >
                    <MenuItem value="all">Todos</MenuItem>
                    <MenuItem value="awaiting_disclaimer">
                      Aguardando termo
                    </MenuItem>
                    <MenuItem value="awaiting_user_name">
                      Aguardando nome
                    </MenuItem>
                    <MenuItem value="awaiting_form_selection">
                      Aguardando seleção
                    </MenuItem>
                    <MenuItem value="in_progress">Em andamento</MenuItem>
                    <MenuItem value="completed">Concluído</MenuItem>
                    <MenuItem value="abandoned">Abandonado</MenuItem>
                  </Select>
                </FormControl>
              </Box>
            </Grid>
          </Grid>
        </Paper>

        {/* Search results */}
        <Typography
          variant="subtitle1"
          fontWeight={600}
          mb={2}
          color="text.primary"
        >
          Resultados ({results.length})
        </Typography>
        {isLoading ? (
          <Box display="flex" justifyContent="center" mt={4}>
            <CircularProgress />
          </Box>
        ) : results.length === 0 ? (
          <Typography color="text.secondary" sx={{ mt: 2 }}>
            Nenhum resultado encontrado. Ajuste os filtros ou tente novamente.
          </Typography>
        ) : (
          <Grid container spacing={3}>
            {results.map((bundle, index) => {
              const answer = bundle?.form_answer || {};
              const summary = bundle?.summary;
              const cardKey = answer?._id || bundle?.id || index;
              const startTime = formatDateTime(answer.created_at);
              const lastUpdate = formatDateTime(answer.updated_at);
              const phoneLabel = formatPhoneNumber(answer.userCellphone);
              const status = answer.formStatus || "unknown";
              const chipColor = statusChipColor[status] || "default";
              const statusLabel = statusLabels[status] || status;
              return (
                <Grid item xs={12} sm={6} md={4} key={cardKey}>
                  <Card
                    variant="outlined"
                    sx={{
                      borderRadius: 2,
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <CardContent sx={{ flexGrow: 1 }}>
                      <Box display="flex" justifyContent="space-between" mb={1}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Telefone
                        </Typography>
                        <Chip
                          label={statusLabel}
                          color={chipColor}
                          size="small"
                        />
                      </Box>
                      <Typography variant="h6" sx={{ mb: 1 }}>
                        {phoneLabel}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Início: {startTime}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Última resposta: {lastUpdate}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Formulário: {answer.formId || "—"}
                      </Typography>
                      {summary ? (
                        <Box mt={2}>
                          <Typography
                            variant="subtitle2"
                            color="text.primary"
                            gutterBottom
                          >
                            Resumo
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            ID da resposta: {summary.formAnswersId || "—"}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Ação recomendada:{" "}
                            {summary.recommended_action || "—"}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Modelo: {summary.model_name || "—"}
                          </Typography>
                        </Box>
                      ) : (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ mt: 2 }}
                        >
                          Resumo ainda não disponível.
                        </Typography>
                      )}
                    </CardContent>
                    <CardActions
                      sx={{ justifyContent: "flex-end", p: 2, pt: 0 }}
                    >
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<VisibilityIcon />}
                        sx={{ textTransform: "none" }}
                        disabled={!summary}
                      >
                        Ver detalhes
                      </Button>
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={<OpenInNewIcon />}
                        sx={{ textTransform: "none" }}
                        disabled={!summary}
                        onClick={
                          summary ? returnFetchPdfCallback(summary) : undefined
                        }
                      >
                        Abrir PDF
                      </Button>
                    </CardActions>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}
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
