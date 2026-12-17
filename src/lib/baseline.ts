import "server-only";
import data from "../../data/baseline.json";
import type { BaselineFile } from "./types";

export function baseline(): BaselineFile {
  return data as BaselineFile;
}
