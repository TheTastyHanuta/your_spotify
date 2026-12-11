import { Button } from "@mui/material";
import { useState } from "react";
import { CopyToClipboard } from "react-copy-to-clipboard";
import { useSelector } from "react-redux";

import Dialog from "../../../components/Dialog";
import LoadingButton from "../../../components/LoadingButton";
import Section from "../../../components/Section";
import Text from "../../../components/Text";
import { alertMessage } from "../../../services/redux/modules/message/reducer";
import { selectUser } from "../../../services/redux/modules/user/selector";
import {
  deletePublicToken,
  generateNewPublicToken,
} from "../../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";

import s from "./index.module.css";

export default function PublicToken() {
  const dispatch = useAppDispatch();
  const user = useSelector(selectUser);
  const location = window.location.origin;
  const [confirmAction, setConfirmAction] = useState<
    "regenerate" | "revoke" | null
  >(null);
  const [working, setWorking] = useState(false);

  const runAction = async (action: "generate" | "regenerate" | "revoke") => {
    setWorking(true);
    try {
      const result =
        action === "revoke"
          ? await dispatch(deletePublicToken())
          : await dispatch(generateNewPublicToken());
      const ok =
        action === "revoke"
          ? deletePublicToken.fulfilled.match(result)
          : generateNewPublicToken.fulfilled.match(result);
      if (ok) {
        setConfirmAction(null);
      }
    } finally {
      setWorking(false);
    }
  };

  const onCopy = () => {
    dispatch(
      alertMessage({
        level: "info",
        message: "Share link copied to clipboard",
      }),
    );
  };

  if (!user) {
    return null;
  }

  const link = `${location}/?token=${user.publicToken}`;

  return (
    <Section title="Share link">
      <Text element="p" className={s.disclaimer} size="normal" greyed>
        Anyone with this link can view your stats in read-only mode.
        Regenerating or revoking it stops older links from working immediately.
        To share a specific view, use &ldquo;Share this page&rdquo; from the
        menu.
      </Text>
      {user.publicToken ? (
        <>
          <SettingLine
            left="Active link"
            right={
              <div className={s.linkRow}>
                <span className={s.linkText}>{link}</span>
                <CopyToClipboard text={link} onCopy={onCopy}>
                  <Button size="small">Copy link</Button>
                </CopyToClipboard>
              </div>
            }
          />
          <SettingLine
            left="Manage link"
            right={
              <div className={s.row}>
                <Button
                  disabled={working}
                  onClick={() => setConfirmAction("regenerate")}>
                  Regenerate
                </Button>
                <Button
                  disabled={working}
                  onClick={() => setConfirmAction("revoke")}>
                  Revoke link
                </Button>
              </div>
            }
          />
        </>
      ) : (
        <SettingLine
          left="No share link active"
          right={
            <LoadingButton
              loading={working}
              onClick={() => void runAction("generate")}>
              Generate share link
            </LoadingButton>
          }
        />
      )}
      <Dialog
        title={
          confirmAction === "revoke"
            ? "Revoke share link?"
            : "Regenerate share link?"
        }
        open={confirmAction !== null}
        onClose={() => !working && setConfirmAction(null)}>
        <Text element="p" size="normal" className={s.dialogText}>
          {confirmAction === "revoke"
            ? "Existing shared links will stop working immediately. You can generate a new share link anytime."
            : "A new share link will be created and all previously shared links will stop working immediately."}
        </Text>
        <div className={s.dialogActions}>
          <Button onClick={() => setConfirmAction(null)} disabled={working}>
            Cancel
          </Button>
          <LoadingButton
            loading={working}
            variant="contained"
            onClick={() => confirmAction && void runAction(confirmAction)}>
            {confirmAction === "revoke" ? "Revoke link" : "Regenerate"}
          </LoadingButton>
        </div>
      </Dialog>
    </Section>
  );
}
