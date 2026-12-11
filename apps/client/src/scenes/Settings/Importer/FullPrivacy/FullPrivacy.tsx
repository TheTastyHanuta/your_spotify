import { UploadFile } from "@mui/icons-material";
import { Button, CircularProgress } from "@mui/material";
import { useRef, useState } from "react";

import Text from "../../../../components/Text";
import { startImportFullPrivacy } from "../../../../services/redux/modules/import/thunk";
import { useAppDispatch } from "../../../../services/redux/tools";

import s from "./index.module.css";

export default function FullPrivacy() {
  const dispatch = useAppDispatch();
  const [files, setFiles] = useState<FileList | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);

  const onImport = async () => {
    setLoading(true);
    if (!files) {
      return;
    }
    await dispatch(startImportFullPrivacy({ files }));
    setLoading(false);
  };

  const wrongFiles = (() => {
    if (!files) {
      return false;
    }
    return Array.from(Array(files.length).keys()).some(
      (i) => !files.item(i)?.name.startsWith("Streaming_History_Audio"),
    );
  })();

  return (
    <div>
      <Text className={s.import} size="normal" greyed>
        Import your complete lifetime listening history from Spotify&apos;s{" "}
        <a
          target="_blank"
          href="https://www.spotify.com/account/privacy/"
          rel="noreferrer">
          Privacy Settings
        </a>{" "}
        (&ldquo;Extended streaming history&rdquo;). Spotify usually takes a few
        weeks to prepare the export. Upload the JSON files starting with{" "}
        <code>Streaming_History_Audio</code>; plays already in your history are
        skipped automatically.
      </Text>
      {/* A real button, so the keyboard can open the file picker too */}
      <input
        ref={fileInput}
        accept=".json"
        multiple
        type="file"
        hidden
        onChange={(ev) => setFiles(ev.target.files)}
      />
      <Button
        startIcon={<UploadFile />}
        onClick={() => fileInput.current?.click()}>
        Select Streaming_History_Audio JSON files
      </Button>
      {files &&
        Array.from(Array(files.length).keys()).map((i) => (
          <Text key={i} element="div" size="normal">
            {files.item(i)?.name}
          </Text>
        ))}
      {wrongFiles && (
        <Text className={s.alert} size="normal">
          Some files do not start with <code>Streaming_History_Audio</code>; the
          import might fail.
        </Text>
      )}
      {files && !wrongFiles && (
        <Text className={s.noalert} size="normal">
          Files look ready to import.
        </Text>
      )}
      {files && (
        <div className={s.importButton}>
          {!loading && (
            <Button variant="contained" onClick={() => onImport()}>
              Import
            </Button>
          )}
          {loading && <CircularProgress size={16} />}
        </div>
      )}
    </div>
  );
}
