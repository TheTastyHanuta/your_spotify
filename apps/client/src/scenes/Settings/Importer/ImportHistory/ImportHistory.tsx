import { CircularProgress } from "@mui/material";
import clsx from "clsx";
import { useSelector } from "react-redux";

import Text from "../../../../components/Text";
import ThreePoints from "../../../../components/ThreePoints";
import { DateFormatter } from "../../../../services/date";
import { selectImportStates } from "../../../../services/redux/modules/import/selector";
import {
  cleanupImport,
  pauseImport,
  startImportPrivacy,
} from "../../../../services/redux/modules/import/thunk";
import {
  ImporterStateStatus,
  ImporterStateType,
} from "../../../../services/redux/modules/import/types";
import { useAppDispatch } from "../../../../services/redux/tools";
import { compact } from "../../../../services/tools";
import SettingLine from "../../SettingLine";

import s from "./index.module.css";

const typeToLabel: Record<ImporterStateType, string> = {
  [ImporterStateType.privacy]: "Account data",
  [ImporterStateType.fullPrivacy]: "Extended streaming history",
};

const statusToString: Record<ImporterStateStatus, string> = {
  "failure-removed": "Failed and cleaned",
  failure: "Failed",
  progress: "In progress",
  success: "Success",
  waiting: "Waiting for Spotify",
  paused: "Paused",
};

export default function ImportHistory() {
  const dispatch = useAppDispatch();
  const imports = useSelector(selectImportStates);

  const cleanImport = async (id: string) => {
    dispatch(cleanupImport(id)).catch(console.error);
  };

  const onImport = async (id: string) => {
    await dispatch(startImportPrivacy({ id }));
  };

  if (!imports) {
    return <CircularProgress />;
  }

  return (
    <div className={s.importhistory}>
      <h3 className={s.title}>Import history</h3>
      {imports.map((st) => (
        <SettingLine
          key={st._id}
          left={
            <>
              <Text element="div" size="normal" className={s.date}>
                {DateFormatter.toDateTime(new Date(st.createdAt))}
              </Text>
              <Text element="div" size="normal" greyed>
                {typeToLabel[st.type] ?? st.type} ·{" "}
                {st.status === "waiting" && st.budgetWait
                  ? "Waiting for the daily request budget"
                  : statusToString[st.status]}
              </Text>
            </>
          }
          right={
            <div className={s.right}>
              <Text size="normal">
                <span className={clsx("num", s.count)}>
                  {st.current.toLocaleString()}/{st.total.toLocaleString()}
                </span>
                {st.status === "progress" && st.lookups && (
                  <Text className={s.note} size="small">
                    Looking up songs on Spotify:{" "}
                    <span className="num">
                      {st.lookups.done.toLocaleString()}/
                      {st.lookups.total.toLocaleString()}
                    </span>
                  </Text>
                )}
                {st.status === "waiting" && (
                  <Text className={s.note} size="small">
                    {st.rateLimitedUntil
                      ? `${st.budgetWait ? "Budget frees up around" : "Spotify blocks requests until"} ${DateFormatter.toDateTime(new Date(st.rateLimitedUntil))}, `
                      : ""}
                    continues on its own
                  </Text>
                )}
              </Text>
              <ThreePoints
                items={compact([
                  st.status === "progress" || st.status === "waiting"
                    ? {
                        label: "Pause",
                        onClick: () => dispatch(pauseImport(st._id)),
                      }
                    : undefined,
                  st.status === "failure" || st.status === "paused"
                    ? {
                        label: st.status === "paused" ? "Resume" : "Retry",
                        onClick: () => onImport(st._id),
                      }
                    : undefined,
                  st.status === "failure" ||
                  st.status === "waiting" ||
                  st.status === "paused"
                    ? {
                        label: st.status === "failure" ? "Clean up" : "Cancel",
                        onClick: () => cleanImport(st._id),
                        style: "destructive",
                      }
                    : undefined,
                ])}
              />
            </div>
          }
        />
      ))}
    </div>
  );
}
