import { MoreHoriz, MoreVert } from "@mui/icons-material";
import { IconButton, Menu, MenuItem } from "@mui/material";
import clsx from "clsx";
import { useId, useState } from "react";

import s from "./index.module.css";

export interface ThreePointItem {
  label: string;
  onClick: () => void;
  style?: "normal" | "destructive";
  disabled?: boolean;
}

interface ThreePointsProps {
  items: ThreePointItem[];
  horizontal?: boolean;
  ariaLabel?: string;
}

export default function ThreePoints({
  items,
  horizontal,
  ariaLabel = "More actions",
}: ThreePointsProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const menuId = useId();

  if (items.length === 0) {
    return null;
  }

  const open = Boolean(anchorEl);
  const close = () => setAnchorEl(null);

  return (
    <>
      <IconButton
        size="small"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open ? "true" : undefined}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => setAnchorEl(event.currentTarget)}>
        {horizontal ? (
          <MoreHoriz fontSize="small" />
        ) : (
          <MoreVert fontSize="small" />
        )}
      </IconButton>
      <Menu id={menuId} open={open} anchorEl={anchorEl} onClose={close}>
        {items.map((item) => (
          <MenuItem
            key={item.label}
            disabled={item.disabled}
            className={clsx(item.style === "destructive" && s.destructive)}
            onClick={() => {
              close();
              item.onClick();
            }}>
            {item.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
