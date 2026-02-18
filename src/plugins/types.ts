import type { ArchiveTree } from "../core/archive";

export type ConvertDirection = "switch_to_pc" | "pc_to_switch";

export interface ConvertOutput {
  tree: ArchiveTree;
  suggestedName: string;
  notes: string[];
}

export interface GamePlugin {
  id: string;
  name: string;
  description: string;
  supports: ConvertDirection[];
  detect: (tree: ArchiveTree, direction: ConvertDirection) => boolean;
  convert: (tree: ArchiveTree, direction: ConvertDirection) => Promise<ConvertOutput>;
}
