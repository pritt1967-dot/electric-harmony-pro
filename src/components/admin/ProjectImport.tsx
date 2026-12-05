import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArchiveRestore, CheckCircle2, Download, FileArchive, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/browser-client";
import type { ImportEvent, ImportReport, ImportValidation } from "@/lib/project-import-shared";

function downloadJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

async function authHeader(): Promise<Record<string, string>> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) throw new Error("Сессия администратора истекла. Войдите ещё раз.");
  return { Authorization: `Bearer ${data.session.access_token}` };
}

export function ProjectImport() {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<ImportValidation | null>(null);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState<"preview" | "import" | null>(null);
  const [progress, setProgress] = useState({ completed: 0, total: 0, message: "" });
  const [log, setLog] = useState<string[]>([]);
  const [report, setReport] = useState<ImportReport | null>(null);

  const reset = () => {
    setValidation(null);
    setBackupDownloaded(false);
    setConfirmed(false);
    setProgress({ completed: 0, total: 0, message: "" });
    setLog([]);
    setReport(null);
  };

  const addLog = (message: string) => setLog((current) => [...current, message].slice(-100));

  const preview = async () => {
    if (!file || busy) return;
    setBusy("preview");
    reset();
    try {
      const form = new FormData();
      form.append("action", "preview");
      form.append("archive", file);
      const response = await fetch("/api/admin/project-import", { method: "POST", headers: await authHeader(), body: form });
      const body = await response.json() as ImportValidation & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Не удалось проверить архив");
      setValidation(body);
      addLog(`Проверка завершена: ${body.counts.projects} объектов, ${body.counts.images} фото, ${body.counts.videos} видео. Записи не изменялись.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось проверить архив");
    } finally {
      setBusy(null);
    }
  };

  const runImport = async () => {
    if (!file || !validation || validation.errors.length || !backupDownloaded || !confirmed || busy) return;
    if (!window.confirm(`Начать импорт ${validation.counts.projects} объектов? Существующие Storage-файлы не будут удалены.`)) return;
    setBusy("import");
    setReport(null);
    setLog([]);
    try {
      const form = new FormData();
      form.append("action", "import");
      form.append("archive", file);
      form.append("expected_sha256", validation.archive_sha256);
      form.append("confirmation", "IMPORT");
      form.append("backup_confirmed", "true");
      const response = await fetch("/api/admin/project-import", { method: "POST", headers: await authHeader(), body: form });
      if (!response.ok) {
        const body = await response.json() as { error?: string };
        throw new Error(body.error ?? "Импорт не запущен");
      }
      if (!response.body) throw new Error("Сервер не вернул прогресс импорта");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const consume = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line) as ImportEvent;
        if (event.type === "start") setProgress({ completed: 0, total: event.total_steps, message: "Импорт начат" });
        if (event.type === "backup") setValidation((current) => current ? { ...current, backup: event.backup } : current);
        if (event.type === "progress") {
          setProgress({ completed: event.completed, total: event.total, message: event.message });
          addLog(event.message);
        }
        if (event.type === "complete") {
          setReport(event.report);
          addLog(`Готово: создано ${event.report.projects_created}, обновлено ${event.report.projects_updated}, ошибок ${event.report.projects_failed}.`);
          if (!event.report.projects_failed) toast.success("Импорт завершён без ошибок");
          else toast.error("Импорт завершён с ошибками. Скачайте отчёт.");
          void queryClient.invalidateQueries({ queryKey: ["admin-projects"] });
          void queryClient.invalidateQueries({ queryKey: ["admin-project-videos"] });
          void queryClient.invalidateQueries({ queryKey: ["site-data"] });
        }
      };
      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        let newline = buffer.indexOf("\n");
        while (newline >= 0) {
          consume(buffer.slice(0, newline));
          buffer = buffer.slice(newline + 1);
          newline = buffer.indexOf("\n");
        }
        if (done) break;
      }
      consume(buffer);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Импорт прерван; повторный запуск не создаст дубликаты");
      addLog(error instanceof Error ? error.message : "Импорт прерван");
    } finally {
      setBusy(null);
    }
  };

  const percent = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <ArchiveRestore className="mt-0.5 size-5 shrink-0 text-brand" />
          <div>
            <h2 className="font-semibold">Импорт объектов из автономного ZIP</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Поддерживается структура SM-ELECTRIC с works.json и CHECKSUMS.txt. Проверка только читает архив и текущие записи — база и хранилище не изменяются.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="project-import-file">ZIP-архив</Label>
            <input
              ref={inputRef}
              id="project-import-file"
              type="file"
              accept=".zip,application/zip"
              disabled={busy !== null}
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-secondary-foreground"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                reset();
              }}
            />
            {file && <p className="text-xs text-muted-foreground">{file.name} · {(file.size / 1024 / 1024).toFixed(2).replace(".", ",")} МБ</p>}
          </div>
          <Button type="button" variant="outline" disabled={!file || busy !== null} onClick={preview}>
            {busy === "preview" ? <Loader2 className="mr-2 size-4 animate-spin" /> : <ShieldCheck className="mr-2 size-4" />}
            Проверить архив
          </Button>
        </div>
      </div>

      {validation && (
        <>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              ["Объекты", validation.counts.projects],
              ["Фотографии", validation.counts.images],
              ["Видео", validation.counts.videos],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border bg-card p-3 text-center sm:p-4">
                <div className="text-2xl font-bold text-brand">{value}</div>
                <div className="mt-1 text-xs text-muted-foreground sm:text-sm">{label}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Проверено контрольных сумм: {validation.checksums_verified}. SHA-256 архива: <span className="break-all font-mono">{validation.archive_sha256}</span></p>

          {validation.errors.length > 0 && (
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertTitle>Импорт заблокирован</AlertTitle>
              <AlertDescription><ul className="mt-2 list-disc space-y-1 pl-5">{validation.errors.map((error) => <li key={error}>{error}</li>)}</ul></AlertDescription>
            </Alert>
          )}
          {validation.warnings.length > 0 && (
            <Alert>
              <TriangleAlert />
              <AlertTitle>Дополнительные сведения</AlertTitle>
              <AlertDescription><ul className="mt-2 list-disc space-y-1 pl-5">{validation.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></AlertDescription>
            </Alert>
          )}

          <div className="rounded-xl border bg-card">
            <h3 className="border-b px-4 py-3 text-sm font-semibold">Сопоставление объектов</h3>
            <ScrollArea className="h-72">
              <div className="divide-y">
                {validation.projects.map((project) => (
                  <div key={project.source_id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="font-medium">{project.title}</p>
                      <p className="break-all text-xs text-muted-foreground">{project.source_slug}{project.matched_by === "slug-alias" ? " · найден по старому slug" : ""}</p>
                    </div>
                    <p className="text-xs text-muted-foreground sm:text-right">{project.action === "create" ? "Создание" : "Обновление"} · {project.images} фото · {project.videos} видео</p>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>

          <div className="rounded-xl border bg-card p-4 sm:p-5">
            <h3 className="font-semibold">Резервная копия и подтверждение</h3>
            <p className="mt-1 text-sm text-muted-foreground">Скачайте JSON с текущими записями затрагиваемых объектов, фотографий и видео. Импорт станет доступен только после этого.</p>
            <Button type="button" variant="outline" className="mt-4" disabled={busy !== null} onClick={() => {
              downloadJson(validation.backup, `sm-electric-backup-${validation.archive_sha256.slice(0, 12)}.json`);
              setBackupDownloaded(true);
              addLog("Резервная копия затрагиваемых записей передана браузеру для скачивания.");
            }}>
              <Download className="mr-2 size-4" /> Скачать резервную копию
            </Button>
            <Label htmlFor="project-import-confirm" className="mt-4 flex cursor-pointer items-start gap-3 text-sm font-normal">
              <Checkbox id="project-import-confirm" checked={confirmed} disabled={!backupDownloaded || busy !== null} onCheckedChange={(value) => setConfirmed(value === true)} />
              <span>Подтверждаю импорт. Существующие UUID сохранятся, старые файлы не будут удалены, повторный запуск не создаст дубликаты.</span>
            </Label>
            <Button type="button" className="mt-4 w-full sm:w-auto" disabled={!backupDownloaded || !confirmed || validation.errors.length > 0 || busy !== null} onClick={runImport}>
              {busy === "import" ? <Loader2 className="mr-2 size-4 animate-spin" /> : <FileArchive className="mr-2 size-4" />}
              Начать импорт
            </Button>
          </div>
        </>
      )}

      {(busy === "import" || progress.total > 0) && (
        <div className="rounded-xl border bg-card p-4" role="status" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate">{progress.message || "Подготовка импорта"}</span><span className="shrink-0 font-medium">{percent}%</span></div>
          <Progress value={percent} className="mt-3" />
          <p className="mt-2 text-xs text-muted-foreground">{progress.completed} из {progress.total} объектов</p>
        </div>
      )}

      {report && (
        <div className="rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-2"><CheckCircle2 className="size-5 text-brand" /><h3 className="font-semibold">Итоговый отчёт</h3></div>
          <p className="mt-2 text-sm text-muted-foreground">Создано: {report.projects_created}; обновлено: {report.projects_updated}; ошибок: {report.projects_failed}. Загружено файлов: {report.files_uploaded}; уже совпадали: {report.files_reused}.</p>
          <p className="mt-1 text-sm text-muted-foreground">Записано фото: {report.images_written}; видео: {report.videos_written}.</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => downloadJson(report, `sm-electric-import-report-${report.archive_sha256.slice(0, 12)}.json`)}><Download className="mr-2 size-4" /> Скачать отчёт</Button>
        </div>
      )}

      {log.length > 0 && (
        <div className="rounded-xl border bg-card p-4">
          <h3 className="text-sm font-semibold">Журнал операции</h3>
          <ScrollArea className="mt-3 max-h-64"><ol className="space-y-1 text-xs text-muted-foreground">{log.map((line, index) => <li key={`${index}-${line}`} className="break-words">{line}</li>)}</ol></ScrollArea>
        </div>
      )}
    </div>
  );
}
