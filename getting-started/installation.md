---
title: "Installation"
layout: single
classes: wide
lang: en
lang-ref: installation
sidebar:
  nav: "docs"
---

{% assign release = site.data.releases.current %}

The recommended installation is **ACNN-CSP {{ release.version }}** for Linux x86-64. The Conda suite installs ACNN, ACNN-Relax, AIRSS, workflow utilities, and their declared runtime dependencies.

## System requirements

- Linux x86-64, with **glibc 2.17 or newer**.
- Conda or Miniforge.
- Access to conda-forge while installing dependencies. The channel archive contains ACNN packages, not a complete offline environment.

VASP or ARES, pseudopotentials, and CALYPSO are installed separately when used. PyXtal, ASE-GA, Phonopy and SeeK-path are provided through the Conda dependencies. CALYPSO is recommended for random structure generation; PyXtal can be selected at deployment.

## Install the release

### 1. Download and verify

Download both files from the [Download page]({{ '/download/' | relative_url }}):

```text
acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz
acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz.sha256
```

Keep them in the same directory and run:

```bash
sha256sum -c acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz.sha256
```

Expected result:

```text
acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz: OK
```

The archive SHA256 is:

```text
{{ release.sha256 }}
```

### 2. Extract the local channel

```bash
tar xzf acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz
```

The resulting layout is:

```text
conda-bld/
├── linux-64/
└── noarch/
```

### 3. Create and activate an environment

From the directory containing `conda-bld/`:

```bash
conda create -n acnn \
  --override-channels \
  -c "file://$PWD/conda-bld" \
  -c conda-forge \
  acnn-suite={{ release.version }}

conda activate acnn
```

The suite includes `acnn`, `acnn-workflow`, `airss` and `ase-ga`. NumPy, SciPy, ASE, CPU LibTorch, OpenBLAS, PyXtal 1.1.5, Phonopy 2.x, SeeK-path and other declared dependencies are resolved by Conda; do not install them manually into the environment before running the checks.

## Verify installation

```bash
acnn-check
check_airss
```

The first check must end with:

```text
ACNN-CSP check passed.
```

Check the installed tools:

```bash
command -v acnn acnn_relax acnn_deploy acnn_sbatch acnn_scheduler
command -v acnn_xtalgen acnn_gagen acnn_dedup acnn_phonon
command -v acnn_dft2seed acnn_ares2xsf
```

To inspect missing shared libraries:

```bash
ldd "$(command -v acnn)" | grep "not found"
ldd "$(command -v acnn_relax)" | grep "not found"
```

Both commands should produce no output.

## Deploy a workflow

```console
$ acnn_deploy \
    -p 40 \
    -s SrB \
    -b Sr-Sr=2.075,Sr-B=1.671,B-B=1.267 \
    -n amd9654 \
    -e vasp
```

The default scheduler is Slurm. Add `-S torque` for Torque or `-S bash` for a single allocated node/dedicated server. The five required options remain the same; `-n` is the native queue name and is not used to submit jobs in Bash mode. Add `-g pyxtal` to use the bundled PyXtal generator.

Check generated environment paths, DFT executables and pseudopotentials before starting. Follow the [CSP tutorial]({{ '/tutorials/crystal-structure-prediction/' | relative_url }}) for online/offline configuration and the [utilities reference]({{ '/technical-reference/utilities/' | relative_url }}) for individual commands.

## Troubleshooting and removal

For an installation report, collect `conda info`, `conda list`, `acnn-check` and the `ldd` outputs above. An unsupported old glibc is not fixed by adding arbitrary library directories to `LD_LIBRARY_PATH`; install on a compatible Linux system.

To remove an unused environment:

```bash
conda env remove -n acnn
```

## Source Installation

This section builds the command-line ACNN core. For the supported Python/ASE interface and Phonopy tools, use the Conda suite above.


ACNN has been successfully tested on the x86_64 Linux platform.

### Dependencies

- LibTorch (Pre-cxx11 ABI for broader platform support)
- OpenBLAS (Accelerated molecular dynamics simulations for CPU) [make USE_OPENMP=1]
- CUDA (Optional: for GPU accelerating. Consider adding cudnn)

### Installation from Source
Extract `torchdemo-x.x.x.tgz` and then navigate into the `torchdemo-x.x.x/` directory:

```console
$ tar -xvf torchdemo-v3.tar.gz

x torchdemo-v3/
x torchdemo-v3/CMakeLists.txt
x torchdemo-v3/README.md
x torchdemo-v3/al/
x torchdemo-v3/al/al-py/
...
x torchdemo-v3/src/utilities.h
x torchdemo-v3/src/utilsnnp.cpp
x torchdemo-v3/src/utilsnnp.h

$ cd torchdemo-v3
```

Modify `prefix.cmake` for specifying the path of the dependency package.
```cmake
# user modify
set(CUDA_TOOLKIT_ROOT_DIR /path/to/cuda)        # optional
set(CMAKE_CXX_COMPILER /path/to/c++compiler)    # required
set(Torch_DIR /path/to/libtorch)                # required
set(OpenBLAS_DIR /path/to/openblas)             # required
set(Python_EXECUTABLE /python/to/python3)       # optional  for python interface
set(pybind11_DIR /path/to/pybind11)             # optional  for python interface(see Python Interface)
```

Execute the following compound command to perform a default installation:

```console
$ cmake -B build
$ cmake --build build --target acnn
```

The executables will be located in `torchdemo-v3/build`.
You may consider adding the directory of the executable programs to your `$PATH`. 

```console
export PATH=$(pwd)/build:$PATH
```

To confirm that the installation was successful, execute the following command:

```console
$ acnn
```

The output menu will provide instructions on how to use ACNN for simulations. Additionally, try creating an input control file.
> **Note:** It is strongly recommended to use `g++` version 9 or higher to build ACNN and utilities. Other compiler families (such as `ifort`) are not supported.

**License.** Please refer to the licenses of the individual software components included in this toolkit.
