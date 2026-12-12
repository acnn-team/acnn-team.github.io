---
title: "Utilities"
layout: single
classes: wide
lang: en
lang-ref: utilities
sidebar:
  nav: "docs"
---

This reference describes the tools installed by ACNN-CSP 1.4.0. It covers deployment, scheduler control, structure generation and deduplication, DFT conversion, phonons, databases and analysis.

## Deployment and scheduler helpers

### `acnn_deploy`

Deploy an active-learning workflow:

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
| `-p, --pressure` | Required pressure in GPa. |
| `-s, --seed` | Required chemical system; correctly capitalized element symbols. |
| `-b, --minbonds` | Required positive distance for every unordered element pair, including same-element pairs, in Å. |
| `-n, --partition` | Required native queue/partition name; `-n ""` uses its default. Bash does not submit to this queue. |
| `-e, --backend` | Required DFT backend: `vasp` or `ares`. |
| `-g, --generator` | Random generator: `calypso` (default) or `pyxtal`. |
| `-S, --scheduler` | Task system: `slurm` (default), `torque` or `bash`. |

Each option may appear only once. Both DFT backends are generated; `auto` and `auto-online` use the selected backend. `-S bash` creates named job scripts such as `FPSrB-vasp.sh`, `TRAINSrB.sh` and `RELAXSrB-worker.sh`.

### `acnn_sbatch`

Submit a generated job script through the selected task system:

```bash
acnn_sbatch sub-vasp.sh
# Bash deployment, from its DFT directory:
acnn_sbatch FPSrB-vasp.sh
```

The helper selects `sbatch`, `qsub`, or background Bash execution. Use scripts deployed for the corresponding scheduler; it does not translate arbitrary Slurm directives into PBS resource requests. Submission failures are reported and retried every 30 seconds. A response that may already contain an accepted job ID is not blindly resubmitted.

### `acnn_wait`

Wait for the current user's matching jobs to finish; the default interval is 30 seconds:

```bash
acnn_wait FPSrB
acnn_wait TRAINSrB
acnn_wait RELAXSrB
```

Slurm/Torque are selected from the job environment and available commands. A Bash deployment's `.acnn-scheduler` marker selects local process tracking; keep the workflow under that project directory. Bash job names come from the script filename. Use different job names for simultaneously running projects, and update the submission, wait and limit names together when renaming.

### `acnn_limitjob`

Wait until the matching job count is below a limit. The default polling interval is 20 seconds:

```bash
acnn_limitjob FPSrB 4
```

DFT batch scripts use this command to control concurrency. It applies to Slurm, Torque and Bash with the same interface.

### `acnn_scheduler`

Shared scheduler interface used by the wrappers:

```bash
acnn_scheduler jobs --name RELAXSrB
acnn_scheduler jobs --name RELAXSrB --directory "$PWD" --exact-directory
```

Normal workflow use remains `acnn_sbatch`, `acnn_wait` and `acnn_limitjob`. Slurm/Torque detection does not need a project marker; only Bash deployment creates one.

## Random and genetic structure generation

### `acnn_xtalgen`

Generate symmetry-constrained random structures with PyXtal, using the full cell composition and volume:

```bash
acnn_xtalgen --formula Sr4B25 --count 5 --volume 250 \
  --bonds 'Sr-Sr=2.075,Sr-B=1.671,B-B=1.267' \
  --output xtal_output
```

Compatible groups in 2–230 are screened using Wyckoff multiplicities. Groups are shuffled in complete rounds, and failed attempts are replaced until the requested count or `--max-attempts` is reached. `--timeout` defaults to 30 seconds per attempt. `--sg-cache FILE` caches the compatible-group list. Outputs include named `.res` files, `generated_res.list`, `generation.json` and `attempts.jsonl`; `--res-dir DIR` places RES files separately. The generated POSCAR representation uses `Direct`.

### `acnn_gagen`

Generate unrelaxed RES offspring from parent RES structures with the same full-cell composition:

```bash
acnn_gagen -p KEEP -o children -n 20 \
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

Use `--single-parent-mutations` to allow mutations when only one distinct parent remains. Children use method codes `GC`, `GS`, `GR`, `GP`, `GM`, with matching filenames and RES internal names. They carry an unrelaxed marker and unknown-energy placeholders; optimize them before treating them as ranked results.

Online workers choose a fresh seed for each batch. Their defaults are GA enabled, ratio 0.5, bond scale 0.7 and timeout 60 seconds per child; random generation fills missing GA children. ASE-GA 1.0.3 is included by the Conda dependency recipe.

## Structure deduplication

### `acnn_dedup`

Deduplicate full-cell AIRSS/ACNN `.res` files:

```bash
acnn_dedup
acnn_dedup -d KEEP -d new_batch -l 2
find RELAX -type f -name '*.res' | acnn_dedup -l 3 -j 4
acnn_dedup -d candidates --reference PD -r -l 3 --format list > selected.list
```

With no paths it scans `.res` files in the current directory, or reads paths from a pipe. Add `-r` for recursive directory scans. Other structure formats are not accepted; unreadable/invalid RES inputs are skipped. An empty input prints only the table header.

| Level | Matching stages |
| --- | --- |
| 1 | Same atom count, identical valid space-group strings, ΔH≤0.0001 eV/atom and ΔV≤0.0001 Å³/atom. Pressure is not compared. |
| 2 (default) | Level 1, then an element-aware PDD fingerprint, tolerance 0.01 Å. It can compare different fu counts. |
| 3 | Level 1 and PDD, then strict StructureMatcher tolerances. |
| 4 | Level 1 and PDD, then looser StructureMatcher tolerances. |

Levels 3/4 differ only in their final StructureMatcher tolerance; level 4 does not repeat level 3. Comparison groups use reduced composition. Representatives default to the lowest enthalpy per atom; `--order input` preserves the first match. Reference matches exclude candidates regardless of energy. `--keep N` truncates each composition after deduplication. `-j` parallelizes composition groups.

The table reports volume/enthalpy per fu, original-cell nfu and group size. For each formula, the minimum enthalpy is absolute and the other values are relative. Input files are retained unless `--delete` is explicitly added; it removes duplicates, not unique representatives omitted by `--keep`. Online KEEP uses level 2 and PPR uses level 3 by default.

## DFT output to seed structures

### `acnn_dft2seed`

Use the backend-detecting entry point, or call a backend directly:

```bash
acnn_dft2seed calculation/OUTCAR SEED/Sr.res
acnn_dft2seed calculation/ares.log SEED/B.res
acnn_dft2seed calculation/ SEED/reference.res
acnn_outcar2seed OUTCAR SEED/Sr.res
acnn_ares2seed ares.log SEED/B.res
```

Directory input must contain exactly one report backend. VASP uses the final completed, electronically converged frame; ARES supports 2026 SCF reports. `cabal` and `rres` write the RES geometry, name and symmetry.

RES pressure is the external input pressure in GPa (`PSTRESS/10` for VASP, recorded `[LATT] PRESS` for ARES). If absent, pressure can be inferred from the reported enthalpy/free-energy difference and volume. Enthalpy is the total cell enthalpy, including external pV once, not per atom or fu. The RES internal name matches the output basename. Incomplete input reports `INCOMPLETE` and preserves existing endpoints.

### `acnn_outcar2seed`

VASP-specific entry: `acnn_outcar2seed OUTCAR OUTPUT.res`, using the validation and RES metadata rules above.

### `acnn_ares2seed`

ARES 2026-specific entry: `acnn_ares2seed ares.log OUTPUT.res`, using the validation and RES metadata rules above.

## DFT output to ACNN training data

### `dft2xsf` and the VASP converters

The workflow's shared conversion entry recognizes VASP/ARES per calculation:

```bash
dft2xsf DFT XSF 0 SrB
```

It writes `XSF/IT0/IT0_SCF_*.xsf` and `IT0_OPT_*.xsf`. VASP SCF groups export all validated frames; OPT groups export only the final frame. One converter process is reused per group.

Single-file and batch VASP conversion are also available:

```bash
vasp2xsf.py calculation/OUTCAR > trajectory.xsf
vasp2xsf_end.py calculation/OUTCAR > final.xsf
find DFT/IT0/SCF -name OUTCAR | vasp2xsf.py -o XSF/IT0 -p IT0_SCF_
```

Reports must finish normally and have electronic SCF convergence for every exported frame. Energy, forces and stress must be present and finite. Missing labels are never replaced with zeros; invalid calculations report `INCOMPLETE` and batch conversion continues. POSCAR/XDATCAR geometry alone cannot supply training labels.

### `acnn_ares2xsf`

Read ARES 2026 `ares.log` directly:

```bash
acnn_ares2xsf calculation/ares.log > sample.xsf
acnn_ares2xsf -d DFT/IT0 -o XSF/IT0
find DFT/IT0/SCF -name ares.log | acnn_ares2xsf -o XSF/IT0 -p IT0_SCF_
```

Batch mode converts and writes one report at a time in one process. Output names include relative calculation paths. It validates completion, electronic convergence, species, atom counts and units, then writes total energy, positions, forces and the virial. Incomplete calculations report `INCOMPLETE` without stopping the batch or overwriting a valid existing result. The reader handles ARES 2026 SCF reports; relaxation trajectories are not supported.

### `acnn_recycling`

Convert complete labeled outputs through the general dataset interface:

```bash
acnn_recycling run*/OUTCAR
acnn_recycling --calc qe --outdir qe_xsf run*/scf.out
```

VASP labels pass the shared finite-property/convergence checks. Geometry-only VASP inputs cannot become labeled training data. For ARES 2026, use `acnn_ares2xsf` above.

### `acnn_checkdt`

Check `.xsf` data for excessive force components:

```bash
acnn_checkdt -f 50 XSF/IT0
```

The standalone defaults are 75 eV/Å and the current directory. Rejected files have the `.xsf` suffix removed so subsequent training scans exclude them.

## Harmonic phonon screening

### `acnn_phonon`

Run force-constant and phonon calculations using an ACNN model:

```bash
acnn_phonon model-last candidate.res -o candidate.phonon
acnn_phonon model-last candidate.res --supercell 3 3 3 --mesh 20 20 20
acnn_phonon model-last candidate.res --pressure 40 --fixed-cell
```

The default relaxes the cell and positions at the external pressure from RES or `--pressure`, with primitive reduction before and after relaxation. `--fixed-cell` relaxes positions only; `--keep-cell` keeps the input cell representation. Default force/stress thresholds are 1e-4 eV/Å and 0.01 GPa. `--no-relax` skips optimization but retains equilibrium checks.

Default supercell spans are at least 12 Å (maximum 2000 atoms), displacement 0.01 Å and q mesh 20×20×20. These parameters require convergence checks for final scientific results. The output directory must be new. Outputs include:

- Run records: `summary.json`, `run.log`, `model.log`.
- Structures: `POSCAR`, `PRIMITIVE.vasp`.
- Force constants: `FORCE_CONSTANTS`, `phonopy_params.yaml`.
- Bands and mesh: `band.yaml`, `mesh.npz`.
- Density of states and plot: `total_dos.dat`, `band_dos.png`.

If the input omits elements present in the model, supply the full set, e.g. `--types Sr B`. Stable/unstable/borderline reports refer to sampled q points; failed calculations are not reported as stable. This command does not submit DFT jobs or train a model.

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
