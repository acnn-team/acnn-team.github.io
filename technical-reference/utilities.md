---
title: "Utilities"
layout: single
classes: wide
lang: en
lang-ref: utilities
sidebar:
  nav: "docs"
---

Command-line utilities included in ACNN-CSP {{ site.data.releases.current.version }}.

## Deployment and scheduler helpers

### `acnn_deploy`

Deploy a complete active-learning run directory.

```console
$ acnn_deploy \
    -p 40 \
    -s SrB \
    -b Sr-Sr=2.075,Sr-B=1.671,B-B=1.267 \
    -n amd9654 \
    -e vasp
```

| Option | Meaning |
| --- | --- |
| `-p, --pressure` | Target pressure in GPa. |
| `-s, --seed` | Chemical system, e.g. `SrB`. |
| `-b, --minbonds` | Minimum distance for each element pair, including like pairs (Å). |
| `-n, --partition` | Slurm partition or Torque queue. Optional in Bash mode. |
| `-e, --backend` | DFT backend (`vasp`, `ares` or `qe`). |
| `-g, --generator` | Random generator: `calypso` (default) or `pyxtal`. |
| `-S, --scheduler` | Task system: `slurm` (default), `torque` or `bash`. |

Slurm and Torque require the first five options. Each option may appear only once.

### `acnn_sbatch`

Submit a job script using Slurm, Torque or Bash.

```console
$ acnn_sbatch sub-vasp.sh
# Bash deployment, from its DFT directory:
$ acnn_sbatch FPSrB-vasp.sh
```

### `acnn_wait`

Wait for all your jobs with the specified name to finish.

```console
$ acnn_wait FPSrB
$ acnn_wait TRAINSrB
$ acnn_wait RELAXSrB
```

In Bash mode, run these commands from the project directory or a subdirectory. Use distinct job names for concurrent projects.

### `acnn_limitjob`

Wait until fewer than four `FPSrB` jobs remain before submitting another.

```console
$ acnn_limitjob FPSrB 4
```

### `acnn_scheduler`

List jobs by name or working directory.

```console
$ acnn_scheduler jobs --name RELAXSrB
$ acnn_scheduler jobs --name RELAXSrB --directory "$PWD" --exact-directory
```

## Random and genetic structure generation

### `acnn_xtalgen`

Generate random structures with PyXtal. Specify the full cell composition and volume (Å³).

```console
$ acnn_xtalgen --formula Sr4B25 --count 5 --volume 250 \
  --bonds 'Sr-Sr=2.075,Sr-B=1.671,B-B=1.267' \
  --output xtal_output
```

The default search covers compatible space groups from 2 to 230. Each attempt has a 30-second timeout. Use `--sg-cache FILE` to reuse the group list.

### `acnn_gagen`

Generate offspring from parent `.res` files with the same atom count for each element.

```console
$ acnn_gagen -p KEEP -o children -n 20 \
  -d Sr-Sr=2.075 Sr-B=1.671 B-B=1.267 -b 0.7 -T 60 -s 140
```

| Option | Meaning |
| --- | --- |
| `-p, --parents` | Parent RES directory. |
| `-o, --output` | Child output directory. |
| `-n, --number` | Target child count. Timed-out targets are skipped. |
| `-f, --fractions` | Five operator weights: crossover, strain, rattle, permutation, permutation-plus-strain. Default: `3 3 2 1 1`. |
| `-d, --min-distances` | Pair cutoffs written as separate `A-B=Å` arguments. |
| `-b, --bond-scale` | Scale all cutoffs; standalone default `1.0`. |
| `-T, --timeout` | Limit per target child, including retries; standalone default `infinite`. |
| `-s, --seed` | Random seed; standalone default 42. |

Use `--single-parent-mutations` when only one parent remains. Relax the offspring before ranking them by enthalpy.

## Structure deduplication

### `acnn_dedup`

Deduplicate `.res` structures by reduced composition.

```console
$ acnn_dedup
$ acnn_dedup -d KEEP -d new_batch -l 2
$ find RELAX -type f -name '*.res' | acnn_dedup -l 3 -j 4
$ acnn_dedup -d candidates --reference PD -r -l 3 --format list > selected.list
```

With no arguments, read paths from a pipe or scan the current directory. Use `-r` to include subdirectories and `-j` to process compositions in parallel.

| Level | Matching stages |
| --- | --- |
| 1 | Same atom count, identical valid space-group strings, ΔH≤0.0001 eV/atom and ΔV≤0.0001 Å³/atom. Pressure is not compared. |
| 2 (default) | Level 1, then an element-aware PDD fingerprint, tolerance 0.01 Å. It can compare different fu counts. |
| 3 | Level 2, then StructureMatcher with strict tolerances. |
| 4 | Level 2, then StructureMatcher with looser tolerances. |

By default, keep the lowest enthalpy per atom in each group. `--order input` keeps the first match. `--reference` excludes matches to reference structures. `--keep N` limits the results per composition.

Volume and enthalpy are per formula unit. For each composition, the lowest enthalpy is absolute and the others are relative to it.

`--delete` removes duplicates, including reference matches. Files excluded only by `--keep` are preserved.

## DFT output to seed structures

### `acnn_findpsd`

List pseudopotential filenames in element order for ARES or QE. Matching uses filenames only.

```console
$ acnn_findpsd -d DFT Sr B
```

### `acnn_dft2seed`

Convert a VASP, ARES or Quantum ESPRESSO calculation to an endpoint `.res` file.

```console
$ acnn_dft2seed calculation/OUTCAR SEED/Sr.res
$ acnn_dft2seed calculation/ares.log SEED/B.res
$ acnn_dft2seed calculation/ SEED/reference.res
```

A directory must contain one of `OUTCAR`, `ares.log` or `pw.out`. If several exist, specify the file.

The RES file records pressure (GPa) and total cell enthalpy (eV), including pV. Incomplete input reports `INCOMPLETE` and leaves existing files unchanged.

### `acnn_outcar2seed`

Convert the final electronically converged VASP frame.

```console
$ acnn_outcar2seed OUTCAR SEED/Sr.res
```

### `acnn_ares2seed`

Convert a converged ARES 2026 `scf`, `relax` or `vc-relax` report.

```console
$ acnn_ares2seed ares.log SEED/B.res
```

### `acnn_qe2seed`

Convert a converged QE `scf`, `relax` or `vc-relax` report. Fixed-cell calculations require a `PRESS` warning in `pw.out`. For `vc-relax`, the pressure comes from the final SCF stress report.

```console
$ acnn_qe2seed pw.out SEED/Sr.res
```

## DFT output to ACNN training data

### `dft2xsf` and the VASP converters

Convert DFT results from one iteration to `.xsf` training files. VASP, ARES and QE are detected automatically.

```console
$ dft2xsf DFT XSF 0 SrB
```

This example writes to `XSF/IT0/`. For VASP, SCF exports all valid frames and OPT exports the last frame.

Single-file and batch VASP conversion are also available:

```console
$ vasp2xsf.py calculation/OUTCAR > trajectory.xsf
$ vasp2xsf_end.py calculation/OUTCAR > final.xsf
$ find DFT/IT0/SCF -name OUTCAR | vasp2xsf.py -o XSF/IT0 -p IT0_SCF_
```

Each frame requires electronic convergence, energy, forces and stress. Batch conversion reports `INCOMPLETE` for invalid inputs and continues.

### `acnn_ares2xsf`

Convert ARES 2026 single-point SCF results to `.xsf` files.

```console
$ acnn_ares2xsf calculation/ares.log > sample.xsf
$ acnn_ares2xsf -d DFT/IT0 -o XSF/IT0
$ find DFT/IT0/SCF -name ares.log | acnn_ares2xsf -o XSF/IT0 -p IT0_SCF_
```

Batch mode writes one file per calculation. Incomplete reports are skipped without overwriting existing results.

### `acnn_qe2xsf`

Convert Quantum ESPRESSO single-point SCF results to `.xsf` files.

```console
$ acnn_qe2xsf calculation/pw.out > sample.xsf
$ acnn_qe2xsf -d DFT/IT0 -o XSF/IT0
```

### `acnn_recycling`

Convert VASP or Quantum ESPRESSO outputs to training data.

```console
$ acnn_recycling run*/OUTCAR
$ acnn_recycling --calc qe --outdir qe_xsf run*/scf.out
```

### `acnn_checkdt`

Check `.xsf` data for excessive force components:

```console
$ acnn_checkdt -f 50 XSF/IT0
```

The standalone defaults are 75 eV/Å and the current directory. Rejected files have the `.xsf` suffix removed so subsequent training scans exclude them.

## Harmonic phonon screening

### `acnn_phonon`

Run force-constant and phonon calculations using an ACNN model:

```console
$ acnn_phonon model-last candidate.res -o candidate.phonon
$ acnn_phonon model-last candidate.res --supercell 3 3 3 --mesh 20 20 20
$ acnn_phonon model-last candidate.res --pressure 40 --fixed-cell
```

By default, the cell and atomic positions are relaxed at the pressure in the RES file. Use `--pressure` to override it or `--fixed-cell` to relax positions only.

Choose a new output directory. Main outputs include

- Run records: `summary.json`, `run.log`, `model.log`.
- Structures: `POSCAR`, `PRIMITIVE.vasp`.
- Force constants: `FORCE_CONSTANTS`, `phonopy_params.yaml`.
- Bands and mesh: `band.yaml`, `mesh.npz`.
- Density of states and plot: `total_dos.dat`, `band_dos.png`.

If the structure omits an element in the model, specify all model elements with `--types Sr B`. Stability is assessed at the sampled q points.

## Relaxation post-processing and safety checks

### `acnn_bsafe`

Check all `.res` structures in the current directory against pairwise minimum bond distances.

```console
$ acnn_bsafe -b "Sr-Sr=2.075,Sr-B=1.671,B-B=1.267" -x 0.6
```

Options:

| Option | Meaning |
| --- | --- |
| `-b, --bond` | Comma-separated minimum bond distances. |
| `-x` | Scale factor applied to all minimum distances. Default: `1.0`. |

The script prints one row per `.res` file with the structure name, pressure, and `True` or `False`. For unsafe structures, it also reports the offending atom pair, indices, actual distance, and threshold.

### `acnn_ckrelax`

Check ACNN relaxation trajectories, convert safe relaxed structures to `.res`, and keep the last safe structure for unsafe trajectories.

```console
$ export opt_dir="SrB-1 SrB-2 SrB-3"
$ acnn_ckrelax -b "Sr-Sr=2.075,Sr-B=1.671,B-B=1.267" -x 0.6 -p 40 -c 192
```

Options:

| Option | Meaning |
| --- | --- |
| `-b, --bond` | Comma-separated minimum bond distances. |
| `-x` | Scale factor applied to all minimum distances. |
| `-p, --press_in_gpa` | Pressure in GPa written into generated `.res` metadata. |
| `-c, --core` | Number of parallel worker processes. |

`acnn_ckrelax` reads the list of relaxation directories from the environment variable `opt_dir`. Each directory is expected to contain `relax.vasp` and `relax.conv`.

Outputs:

| Case | Output |
| --- | --- |
| Safe final structure | `RELAX_DIR/RELAX_DIR-out.res` |
| Unsafe final structure with a safe earlier step | `RELAX_DIR/RELAX_DIR-limitbonds.res` and a copy in `LIM/` |

The script uses `cabal` when available to annotate symmetry in the generated `.res` file.

## Phase-diagram utilities

### `acnn_pdhtml`

Build a phase diagram from all `.res` files in the current directory and write an interactive HTML plot.

```console
$ acnn_pdhtml
```

Output:

```text
pd.html
```

It uses ASE to read `.res` files and `pymatgen.analysis.phase_diagram` to construct the phase diagram.

### `acnn_pdb`

Print phase-diagram stability information for all `.res` files in the current directory.

```console
$ acnn_pdb
```

The output lists structures sorted by energy above hull. Stable entries are marked with `+`; unstable entries are marked with `-`.

### `acnn_shull`

Print hull information for all `.res` files in the current directory.

```console
$ acnn_shull
```

For each structure, the output includes filename, reduced composition, number of element types, energy above hull, and formation energy per atom.

## Structure database utilities

### `acnn_builddb`

Import `.res` files from a directory tree into a SQLite database.

```console
$ acnn_builddb structures.db RSS/Base
```

Usage:

```console
$ acnn_builddb <DB> <SRC>
```

The database table is `structures(id, filename, content, used)`. Duplicate filenames are ignored, and the command can append to an existing database.

### `acnn_mergedb`

Merge one structure database into another.

```console
$ acnn_mergedb all.db new_batch.db
```

Usage:

```console
$ acnn_mergedb <DST> <SRC>
```

The source database is opened read-only. Duplicate filenames in the destination are ignored.

### `acnn_statdb`

Print summary statistics for a structure database.

```console
$ acnn_statdb structures.db
```

The output reports total, used, and unused structure counts.

## Model and simulation analysis

### `acnn_emodel`

Evaluate an ACNN model on a dataset using the local `in.acnn` template.

```console
$ acnn_emodel model-001 DT
```

Usage:

```console
$ acnn_emodel <MODEL_PATH> <DT_PATH>
```

The script edits `evalmodelpath` and `evaldatapath` in `in.acnn`, runs:

```console
$ acnn -eval in.acnn.tmp
```

then analyzes the output with `evalan.py`. The raw evaluation output is written to `eval-<model_basename>-<dataset_basename>`.

For feed-forward models, set `thread` in `in.acnn` to evaluate structures in parallel. To check results with FP64 automatic differentiation, run `acnn -eval-ad in.acnn` with a model that uses `types` and no attention.

### `acnn_estvol`

Estimate per-element atomic volumes from `.res` structures using a least-squares fit.

```console
$ cat *.res | acnn_estvol
```

The command reads `.res` structures from standard input, calls `cryan -r -l`, extracts formula and volume information, and solves a linear least-squares problem for element volumes.

### `acnn_lmp_thermodata`

Parse LAMMPS thermo blocks and plot each block to PDF.

```console
$ acnn_lmp_thermodata log.lammps
```

Output files are named:

```text
block-0.pdf
block-1.pdf
...
```

Each plot shows thermo columns versus `Step`, with sampled mean and standard-deviation markers.

## Structure manipulation

### `acnn_supercell`

Build a supercell from a structure file and write POSCAR text to standard output.

```console
$ acnn_supercell POSCAR 2,2,1 > POSCAR.super
```

Usage:

```console
$ acnn_supercell <file> <nx,ny,nz>
```

The script uses pymatgen to read the input structure, multiply it by the requested supercell, and print VASP POSCAR format.

### `acnn_symop`

Print symmetry operations for a space group.

```console
$ acnn_symop 166
$ acnn_symop R-3m
```

Usage:

```console
$ acnn_symop <space_group_symbol_or_number>
```

The output includes the space-group symbol, international number, number of symmetry operations, xyz notation, rotation matrices, and translation vectors.

## AIRSS conversion helpers

### `cabal`

`cabal` is an AIRSS utility included for structure-format conversion. It is commonly used to convert between `.res`, POSCAR, CIF, and other formats.

```console
$ cabal res poscar < input.res > POSCAR
$ cabal poscar res < POSCAR > output.res
```

### `ca`

`ca` is a wrapper around AIRSS structure-analysis tools. It is useful for inspecting `.res` files, checking composition and symmetry, and preparing phase-diagram inputs.

### `symm`

Find the space group of a structure:

```console
$ symm test
```

For a file named `test.res`, `symm test` reads the structure and reports the detected symmetry.
