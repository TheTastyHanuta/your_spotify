import { AtmosphereType } from "./redux/modules/user/types";

export const isSnowing = (
  atmosphere: AtmosphereType,
  christmasMusic: boolean | undefined,
) => atmosphere === "snow" || (atmosphere === "auto" && !!christmasMusic);
