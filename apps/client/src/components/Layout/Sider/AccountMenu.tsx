import { ExpandLess } from "@mui/icons-material";
import { Menu, MenuItem } from "@mui/material";
import clsx from "clsx";
import { useState } from "react";
import { CopyToClipboard } from "react-copy-to-clipboard";

import { useShareLink } from "../../../services/hooks/hooks";
import { useNavigate } from "../../../services/hooks/useNavigate";
import { alertMessage } from "../../../services/redux/modules/message/reducer";
import { User } from "../../../services/redux/modules/user/types";
import { useAppDispatch } from "../../../services/redux/tools";

import s from "./index.module.css";

interface AccountMenuProps {
  user: User;
  // Avatar only, for the narrow sidebar
  compact?: boolean;
  active?: boolean;
}

export function useCopyShareLink() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toCopy = useShareLink() ?? "";

  function onCopy() {
    dispatch(
      alertMessage({
        level: "info",
        message: "Copied current page to clipboard with public token",
      }),
    );
  }

  function onMissingToken() {
    navigate("/settings/account");
    dispatch(
      alertMessage({
        level: "info",
        message: "Generate a share link in Settings to share pages",
      }),
    );
  }

  return { toCopy, onCopy, onMissingToken };
}

export default function AccountMenu({
  user,
  compact,
  active,
}: AccountMenuProps) {
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { toCopy, onCopy, onMissingToken } = useCopyShareLink();

  const close = () => setAnchor(null);
  const go = (to: string) => {
    close();
    navigate(to);
  };

  return (
    <div className={s.accountwrap}>
      <button
        type="button"
        className={clsx(
          s.account,
          compact && s.accountcompact,
          active && s.active,
        )}
        aria-label="Account"
        aria-haspopup="menu"
        aria-expanded={anchor ? "true" : undefined}
        onClick={(ev) => setAnchor(ev.currentTarget)}>
        <span className={s.avatar} aria-hidden>
          {user.username.slice(0, 1).toUpperCase()}
        </span>
        {!compact && (
          <>
            <span className={s.username}>{user.username}</span>
            <ExpandLess fontSize="small" className={s.chevron} />
          </>
        )}
      </button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}>
        {!user.isGuest && (
          <MenuItem onClick={() => go("/settings/account")}>Settings</MenuItem>
        )}
        {!user.isGuest &&
          (user.publicToken ? (
            <CopyToClipboard text={toCopy} onCopy={onCopy}>
              <MenuItem onClick={close}>Share this page</MenuItem>
            </CopyToClipboard>
          ) : (
            <MenuItem
              onClick={() => {
                close();
                onMissingToken();
              }}>
              Share this page
            </MenuItem>
          ))}
        <MenuItem onClick={() => go("/logout")}>Log out</MenuItem>
      </Menu>
    </div>
  );
}
