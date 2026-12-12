---
title: "FAQ"
layout: single
classes: wide top-page
lang: zh
lang-ref: faq
---

<div class="faq-list" markdown="1">

<details class="faq-item" markdown="1">
<summary>工作流支持哪些任务系统？如何选择？</summary>

ACNN-CSP 支持 **Slurm、Torque 和单节点 Bash**，在部署时选择：

- `-S slurm`：Slurm，默认选项。
- `-S torque`：Torque。
- `-S bash`：在已分配的单个节点或专用服务器上直接运行。

工作流通过 `acnn_sbatch`、`acnn_wait` 和 `acnn_limitjob` 提交、等待和限制任务数。作业核数与并发数应符合实际可用资源，部署与资源设置见[结构预测教程]({{ '/zh/tutorials/crystal-structure-prediction/' | relative_url }})。

如需支持新的任务系统，需要修改 `acnn_scheduler` 工具及对应的工作流脚本，也可以联系开发者。

</details>

<details class="faq-item" markdown="1">
<summary>原子体积和最小键长有什么作用？应该怎么设置？</summary>

原子体积决定生成结构的初始晶胞大小。工作流根据配比和目标压强自动估算，通常无需手动填写。需要调整初始体积时，可修改对应生成脚本中的 `volume_scale`。

在线随机生成的元素对距离由 `RELAX/dyn_online_calypso_acnn` 或 `RELAX/dyn_online_pyxtal_acnn` 中的 `DIST` 表设置。优化安全检查使用 `in.seed` 中的 `min_bonds`，实际阈值还会乘以 `bonds_scale`：

```bash
min_bonds="Sr-Sr=2.075,Sr-B=1.671,B-B=1.267"
bonds_scale=".7"
```

可参考目标压强下的已知结构或优化结构设置距离。结构频繁进入 `LIM` 时，应检查具体原因，区分势的问题和阈值过严的问题。生成约束与优化安全阈值可以分别调整。

</details>

<details class="faq-item" markdown="1">
<summary>如何设置 <code>RSS/comp.txt</code>？中途可以增加配比吗？</summary>

文件包含两列：完整晶胞的化学式，以及该化学式在每轮在线搜索中请求的候选结构总数：

```text
# formula  structures
SrB        10
SrB2       10
Sr2B5      10
```

相同的化学式字符串会合并，数量相加；`SrB2` 和 `Sr2B4` 表示不同大小的晶胞。第二列是每轮搜索数量，不是每个 batch 的数量，也不等于 DFT 标注数量。

第 0 轮初始化的总量由 `DFT/init_online` 中的 `total_structures` 单独控制，第二列用于后续在线搜索。

可以在下一轮优化队列建立前增加配比或修改数量，在线模式会按更新后的请求生成结构。修改 `comp.txt` 不会改变已经生成的队列。扩展到新的配比范围时，应检查 DFT 训练数据是否覆盖该区域。

</details>

<details class="faq-item" markdown="1">
<summary>如何判断 ACNN 晶体结构预测搜索是否收敛？</summary>

**增加搜索量后，结果是否仍然稳定**

在 online 模式中，可以逐步增加 `RSS/comp.txt` 中每个组分的结构数，并继续主动学习迭代。如果扩大采样后，仍然反复找到已有的低焓结构，且新增候选经过 DFT 验证后没有进一步降低最低焓或改变凸包，说明搜索正在趋于收敛。

**将 `LIM` 作为辅助判断信号**

`RELAX/IT*/LIM` 中保存了触发键长或压力安全限制的结构。如果增加搜索量后，这类结构占实际搜索结构总数的比例仍然较低且稳定，可以作为搜索过程趋于稳定的辅助信号。但 `LIM` 较少并不能单独证明搜索收敛；比较不同迭代时，还应考虑 `bonds_scale` 等安全检查参数的变化。

</details>

<details class="faq-item" markdown="1">
<summary>为什么不同配比的结构数量不均匀？如何增加特定配比的采样？</summary>

在线后处理根据相对凸包能量筛选配比，参数位于 `RELAX/ppr_online` 开头：

```bash
ncomp=120
nstruct=5
```

`ncomp` 限制选取的配比数，`nstruct` 限制每个配比选取的结构数。去重还会排除重复候选及与历史 PD 结构匹配的候选，因此某些配比的新结构会更少，甚至没有。DFT 失败和数据过滤也会进一步影响最终 XSF 数量。

要加强某个配比的搜索，可增加 `RSS/comp.txt` 中该配比的请求数；离线模式可在 `RSS/Base` 中提供更多对应候选。增大 `ncomp` 可扩大配比覆盖，增大 `nstruct` 可为每个配比保留更多合格结构。这些参数是筛选上限，不保证最终标注数据数量相同。

</details>

</div>
