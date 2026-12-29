---
layout: page
permalink: /cv/
title: CV
nav: true
nav_order: 6
---

{% assign months = "Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec" | split: "," %}
{% assign sections = site.data.cv.cv.sections %}

<p class="jump">
  {% for section in sections %}<a href="#{{ section[0] | slugify }}">{{ section[0] }}</a>{% endfor %}
</p>

{% for section in sections %}

<h2 id="{{ section[0] | slugify }}">{{ section[0] }}</h2>
{% for e in section[1] %}
{% assign start = e.start_date | default: e.date | default: e.releaseDate | append: "" | split: "-" %}
{% assign stop = e.end_date | append: "" | split: "-" %}
{% capture from %}{% if start[1] %}{% assign m = start[1] | plus: 0 | minus: 1 %}{{ months[m] }} {% endif %}{{ start[0] }}{% endcapture %}
{% capture to %}{% if stop[1] %}{% assign m = stop[1] | plus: 0 | minus: 1 %}{{ months[m] }} {% endif %}{{ stop[0] | replace: "present", "now" }}{% endcapture %}
{% assign what = e.position | default: e.studyType | default: e.title | default: e.name %}
{% assign where = e.company | default: e.institution | default: e.awarder | default: e.issuer | default: e.publisher %}
<div class="cv-entry{% unless e.summary or e.highlights or e.authors %} tight{% endunless %}">
<div class="when">{{ from }}{% if to != "" and to != from %} to {{ to }}{% endif %}</div>
<div>
<p class="what">{% if e.url %}<a href="{{ e.url }}">{{ what }}</a>{% else %}{{ what | markdownify | remove: "<p>" | remove: "</p>" | strip }}{% endif %}</p>
{% if e.authors %}<p>{{ e.authors | join: ", " | markdownify | remove: "<p>" | remove: "</p>" | strip }}</p>{% endif %}
{% if where %}<p class="where">{{ where | markdownify | remove: "<p>" | remove: "</p>" | strip }}{% if e.location %}, {{ e.location }}{% endif %}</p>{% endif %}
{% if e.keywords %}<p>{{ e.keywords }}</p>{% endif %}
{% if e.summary %}<div class="more">{{ e.summary | markdownify }}</div>{% endif %}
{% if e.highlights %}<ul class="more">{% for h in e.highlights %}<li>{{ h | markdownify | remove: "<p>" | remove: "</p>" | strip }}</li>{% endfor %}</ul>{% endif %}
</div>
</div>
{% endfor %}
{% endfor %}
