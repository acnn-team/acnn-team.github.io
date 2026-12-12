---
title: "安装方法"
layout: single
classes: wide
lang: zh
lang-ref: installation
sidebar:
  nav: "docs"
---

{% assign release = site.data.releases.current %}

推荐安装适用于 Linux x86-64 的 **ACNN-CSP {{ release.version }}**。Conda 套件包含 ACNN、ACNN-Relax、AIRSS、工作流工具及声明的运行时依赖。

## 系统要求

- Linux x86-64，**glibc 2.17 或更新版本**。
- Conda 或 Miniforge。
- 安装依赖时能够访问 conda-forge。channel 压缩包包含 ACNN 发行包，并不是完整的离线环境。

使用 VASP、ARES、赝势或 CALYPSO 时，需要单独准备对应程序和文件。PyXtal、ASE-GA、Phonopy 和 SeeK-path 由 Conda 安装。随机结构生成推荐使用 CALYPSO，也可以在部署时选择 PyXtal。

## 安装发行版

### 1. 下载并校验

从[下载页面]({{ '/zh/download/' | relative_url }})获取以下两个文件：

```text
acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz
acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz.sha256
```

放在同一目录后运行：

```bash
sha256sum -c acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz.sha256
```

预期输出：

```text
acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz: OK
```

安装包的 SHA256 为：

```text
{{ release.sha256 }}
```

### 2. 解压本地 channel

```bash
tar xzf acnn-csp-{{ release.version }}-linux-64-conda-channel.tar.gz
```

解压后的目录结构：

```text
conda-bld/
├── linux-64/
└── noarch/
```

### 3. 创建并激活环境

在包含 `conda-bld/` 的目录中执行：

```bash
conda create -n acnn \
  --override-channels \
  -c "file://$PWD/conda-bld" \
  -c conda-forge \
  acnn-suite={{ release.version }}

conda activate acnn
```

套件包含 `acnn`、`acnn-workflow`、`airss` 和 `ase-ga`。NumPy、SciPy、ASE、CPU LibTorch、OpenBLAS、PyXtal 1.1.5、Phonopy 2.x、SeeK-path 等依赖由 Conda 解析安装；不需要先手动往环境中补装这些依赖。

## 验证安装

```bash
acnn-check
check_airss
```

第一个检查应以以下内容结束：

```text
ACNN-CSP check passed.
```

检查已安装的工具：

```bash
command -v acnn acnn_relax acnn_deploy acnn_sbatch acnn_scheduler
command -v acnn_xtalgen acnn_gagen acnn_dedup acnn_phonon
command -v acnn_dft2seed acnn_ares2xsf
```

检查是否缺少动态库：

```bash
ldd "$(command -v acnn)" | grep "not found"
ldd "$(command -v acnn_relax)" | grep "not found"
```

这两条命令都应没有输出。

## 部署工作流

```console
$ acnn_deploy \
    -p 40 \
    -s SrB \
    -b Sr-Sr=2.075,Sr-B=1.671,B-B=1.267 \
    -n amd9654 \
    -e vasp
```

默认调度系统为 Slurm。Torque 加 `-S torque`；单个已分配节点或独占服务器加 `-S bash`。五个必需参数不变，`-n` 为原生队列名，Bash 模式不会用它提交调度作业。加 `-g pyxtal` 可以选择包内的 PyXtal 生成器。

启动前检查生成脚本中的环境路径、DFT 可执行程序和赝势。在线/离线配置见[结构预测教程]({{ '/zh/tutorials/crystal-structure-prediction/' | relative_url }})，独立命令见[工具参考]({{ '/zh/technical-reference/utilities/' | relative_url }})。

## 排查问题和卸载

反馈安装问题时，请提供 `conda info`、`conda list`、`acnn-check` 和上述 `ldd` 输出。glibc 过旧时，应选择兼容的 Linux 系统，而不是任意追加 `LD_LIBRARY_PATH`。

删除不再使用的环境：

```bash
conda env remove -n acnn
```

## 源码安装

本节用于构建 ACNN 命令行核心程序；需要发行版配套的 Python/ASE 接口和 Phonopy 工具时，请使用上面的 Conda 套件。


ACNN 已在 x86_64 Linux 平台上完成测试。

### 依赖项

- LibTorch（建议使用 pre-cxx11 ABI 版本以获得更好的平台兼容性）
- OpenBLAS（用于 CPU 上的加速分子动力学模拟，可考虑 `make USE_OPENMP=1`）
- CUDA（可选，用于 GPU 加速；可根据需要加入 cuDNN）

### 从源码安装

解压 `torchdemo-x.x.x.tgz`，然后进入源码目录：

```console
$ tar -xvf torchdemo-v3.tar.gz

torchdemo-v3/
torchdemo-v3/CMakeLists.txt
torchdemo-v3/README.md
torchdemo-v3/al/
torchdemo-v3/al/al-py/
...
torchdemo-v3/src/utilities.h
torchdemo-v3/src/utilsnnp.cpp
torchdemo-v3/src/utilsnnp.h

$ cd torchdemo-v3
```

修改 `prefix.cmake`，指定依赖包路径：

```cmake
# user modify
set(CUDA_TOOLKIT_ROOT_DIR /path/to/cuda)        # optional
set(CMAKE_CXX_COMPILER /path/to/c++compiler)    # required
set(Torch_DIR /path/to/libtorch)                # required
set(OpenBLAS_DIR /path/to/openblas)             # required
set(Python_EXECUTABLE /python/to/python3)       # optional  for python interface
set(pybind11_DIR /path/to/pybind11)             # optional  for python interface
```

执行以下命令进行默认构建：

```console
$ cmake -B build
$ cmake --build build --target acnn
```

可执行文件会生成在 `torchdemo-v3/build` 中。可以考虑将该目录加入 `$PATH`：

```console
export PATH=$(pwd)/build:$PATH
```

运行以下命令确认 ACNN 是否可以正常启动：

```console
$ acnn
```

输出菜单会给出 ACNN 模拟相关的使用提示，也可以进一步尝试创建输入控制文件。

> **注意：** 推荐使用 `g++` 9 或更高版本构建 ACNN 及相关工具。不支持 `ifort` 等其它编译器家族。

**许可证。** 请参考该工具包中各个软件组件各自的许可证。
