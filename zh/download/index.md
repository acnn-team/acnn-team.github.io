---
title: "下载"
layout: single
classes: wide top-page download-page
lang: zh
lang-ref: download
permalink: /zh/download/
---

{% assign current = site.data.releases.current %}

<section class="download-hero">
  <p class="download-kicker">ACNN 软件包</p>
  <h2>下载 ACNN-CSP，并查看版本更新记录。</h2>
  <p>ACNN-CSP 目前直接通过官网提供下载，发布形式为 Linux x86-64 本地 Conda channel 压缩包。通过该 channel 安装 ACNN 可执行程序、ACNN-Relax、结构预测和声子工具，声明的依赖由 Conda 从 conda-forge 解析安装。</p>
  <div class="download-actions">
    <a class="download-button" href="{% include download-url.html path=current.download_url %}">下载 ACNN-CSP {{ current.version }}</a>
    <a class="download-link" href="{{ current.checksum_url | relative_url }}">SHA256 校验文件</a>
    <a class="download-link" href="{{ '/zh/installation/' | relative_url }}">查看安装方法</a>
  </div>
</section>

<section class="release-current">
  <div class="release-heading">
    <p class="download-kicker">当前版本</p>
    <h2>{{ current.version }}</h2>
    {% if current.date %}
      <p class="release-date">{{ current.date_zh | default: current.date }}</p>
    {% endif %}
    <p class="release-status">{{ current.status_zh | default: current.status }}</p>
    <p class="release-status">压缩包大小：{{ current.size_bytes }} bytes ({{ current.size_mib }} MiB)</p>
  </div>

  <div class="release-notes-grid">
    <section>
      <h3>新功能</h3>
      <ul>
        {% for item in current.new_features_zh %}
          <li>{{ item }}</li>
        {% endfor %}
      </ul>
    </section>
    {% if current.bug_fixes_zh %}
    <section>
      <h3>问题修复 / 变化</h3>
      <ul>
        {% for item in current.bug_fixes_zh %}
          <li>{{ item }}</li>
        {% endfor %}
      </ul>
    </section>
    {% endif %}
    {% if current.compatibility_zh %}
    <section>
      <h3>兼容性</h3>
      <ul>
        {% for item in current.compatibility_zh %}
          <li>{{ item }}</li>
        {% endfor %}
      </ul>
    </section>
    {% endif %}
  </div>
</section>

<details class="release-history">
  <summary>
    <span class="download-kicker">版本历史</span>
    <span class="release-history-title">历史版本</span>
  </summary>

  {% for release in site.data.releases.history %}
    <article class="release-history-item">
      <div>
        <h3>{{ release.version }}</h3>
        {% if release.date %}
          <p class="release-date">{{ release.date_zh | default: release.date }}</p>
        {% endif %}
      </div>
      <div>
        <p class="release-status">{{ release.status_zh | default: release.status }}</p>
        {% if release.notes_zh %}
          <h4>新功能</h4>
          <ul>
            {% for note in release.notes_zh %}
              <li>{{ note }}</li>
            {% endfor %}
          </ul>
        {% endif %}
        {% if release.changes_zh %}
          <h4>变更</h4>
          <ul>
            {% for change in release.changes_zh %}
              <li>{{ change }}</li>
            {% endfor %}
          </ul>
        {% endif %}
        {% if release.bug_fixes_zh %}
          <h4>问题修复</h4>
          <ul>
            {% for note in release.bug_fixes_zh %}
              <li>{{ note }}</li>
            {% endfor %}
          </ul>
        {% endif %}
        {% if release.compatibility_zh %}
          <h4>兼容性</h4>
          <ul>
            {% for note in release.compatibility_zh %}
              <li>{{ note }}</li>
            {% endfor %}
          </ul>
        {% endif %}
        <div class="release-history-links">
          {% if release.download_url %}
            <a href="{% include download-url.html path=release.download_url %}">下载</a>
          {% endif %}
          {% if release.checksum_url %}
            <a href="{{ release.checksum_url | relative_url }}">SHA256 校验文件</a>
          {% endif %}
        </div>
      </div>
    </article>
  {% endfor %}
</details>
