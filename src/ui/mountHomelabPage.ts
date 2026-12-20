import { labGroups } from "../data/homelab";

export function mountHomelabPage(root: HTMLElement) {
  const count = labGroups.reduce((total, group) => total + group.services.length, 0);
  root.innerHTML = `
    <header class="topbar">
      <a class="brand" href="/#home" aria-label="Accueil"><span class="brand__mark"><canvas id="brand-core" width="38" height="38" aria-hidden="true"></canvas></span><span>MATSETOP</span></a>
      <nav class="nav" aria-label="Navigation principale"><a href="/#services">Services</a><a href="/#projects">Projets</a><a href="/#about">Profil</a><a class="nav__cta" href="/#contact">Contact</a></nav>
    </header>
    <main class="case-study-page homelab-page">
      <article class="case-study-container">
        <header class="case-study-header">
          <a class="back-link" href="/#projects">← Retour au portfolio</a>
          <div class="case-study-meta"><span class="eyebrow">ÉTUDE DE CAS / SYSTÈMES & RÉSEAUX</span><span class="read-time">Décembre 2026</span></div>
          <h1 class="case-study-title">ATSETOP Fleet.<br>Chaque nœud a son rôle.</h1>
          <p class="case-study-lead">Au départ, un seul poste Windows sous WSL2 hébergeait le lab. En séparant hébergement public, supervision et calcul, je réduis le nombre de services qui dépendent d’un même poste.</p>
          <div class="case-study-tags"><span>Linux multi-nœuds</span><span>NEXUS</span><span>Prometheus + Uptime Kuma</span><span>Technitium / DNSSEC</span></div>
        </header>
        <nav class="lab-index" aria-label="Sections du homelab"><a href="#fleet">Fleet</a><a href="#nexus">NEXUS / DNS</a><a href="#cv-ha">Test de secours</a><a href="#publicwatch">Press & Radio</a><a href="#ouchen">Démo Ouchen</a><a href="#architecture">Archive WSL2</a></nav>
        <section class="case-study-section" id="fleet">
          <span class="eyebrow">01 / ARCHITECTURE ACTUELLE</span><h2>Quatre rôles, moins de dépendances</h2>
          <figure class="glass-card lab-flow fleet-overview">
            <figcaption class="lab-route">Visiteurs → Cloudflare → DCHOST <span aria-hidden="true">·</span> CV : secours externe</figcaption>
            <div class="lab-flows">
              <article><h3>DCHOST · Publication</h3><p>Origines web, diffusion de Press et Radio, résolveur DNS secondaire autonome.</p></article>
              <article><h3>FUJI · Supervision</h3><p>Uptime Kuma, DNS primaire Technitium et administration depuis le portable.</p></article>
              <article><h3>CORE · Calcul</h3><p>Station de développement et d’IA, CMS éditorial et Forum encore hébergés sur CORE.</p></article>
              <article><h3>PHŒNIX · En qualification</h3><p>Nœud prévu pour le stockage et les services privés. Pas encore en production.</p></article>
            </div>
          </figure>
          <p class="lab-note">Schéma fonctionnel, sans routes d’administration. L’autonomie complète sans CORE n’est pas encore validée.</p>
        </section>
        <section class="case-study-section" id="nexus">
          <span class="eyebrow">02 / OBSERVABILITÉ</span><h2>NEXUS & DNS Intelligence</h2>
          <p>Prometheus conserve les mesures et Kuma sonde les services. NEXUS regroupe ces signaux. Dans DNS Intelligence, je vérifie la disponibilité, la latence, DNSSEC et le numéro SOA de la zone privée. Une mesure absente reste absente : elle n’est ni un zéro ni une preuve de panne.</p>
          <p>FUJI relaie la résolution publique vers Quad9 ; DCHOST peut la faire en récursion directe. Ils répliquent la zone privée, mais n’utilisent pas le même amont DNS.</p>
          <figure class="fleet-proof">
            <img src="/nexus-service-health-public.webp" width="1368" height="218" loading="lazy" decoding="async" alt="Capture NEXUS Service Health : compteurs de disponibilité issus de Prometheus, détail des sondes masqué.">
            <figcaption>Capture d’archive NEXUS, recadrée : compteurs agrégés uniquement. Ce n’est pas un état en direct.</figcaption>
          </figure>
        </section>
        <section class="case-study-section" id="cv-ha">
          <span class="eyebrow">03 / RÉSILIENCE</span><h2>Le CV reste accessible si l’origine ne répond plus</h2>
          <ol class="lab-lifecycle">
            <li><strong>Primaire</strong><span>DCHOST sert le CV chiffré.</span></li>
            <li><strong>Panne simulée</strong><span>Le Worker sert la copie de secours sans dépendre de CORE ni de DCHOST.</span></li>
            <li><strong>Retour</strong><span>Le trafic revient sur le primaire lorsqu’il répond à nouveau.</span></li>
          </ol>
          <p>En recette privée, HTML, CSS et JavaScript avaient les mêmes empreintes ; les protections HTTP et les refus sur les chemins privés ont été contrôlés. J’ai testé le déverrouillage du vrai CV sur les trois parcours, puis sur la route publique. Aucune panne de production n’a été provoquée pour ce test.</p>
          <a class="back-link" href="https://cv.atsetop.be/">Ouvrir le CV sécurisé ↗</a>
        </section>
        <section class="case-study-section" id="publicwatch">
          <span class="eyebrow">04 / MISE EN PRODUCTION</span><h2>PublicWatch Press & Balboing Radio</h2>
          <div class="lab-flows">
            <article class="glass-card lab-flow"><h3>Press · Séparer l’édition de la diffusion</h3><p>Le CMS éditorial reste sur CORE. DCHOST sert le site public et les médias : un arrêt du CMS suspend les nouvelles publications, sans empêcher de consulter le contenu déjà publié.</p></article>
            <article class="glass-card lab-flow"><h3>Radio · Migrer sans ouvrir le flux privé</h3><p>Liquidsoap prépare l’audio et Icecast le diffuse. J’ai d’abord fait tourner une origine isolée sur DCHOST, puis qualifié le décodage et les transitions avant la bascule. L’accès web reste authentifié.</p></article>
          </div>
          <p class="lab-note">La migration de la diffusion ne prouve pas l’autonomie du Forum ni la stabilité de tous les parcours I2P.</p>
        </section>
        <section class="case-study-section" id="ouchen">
          <span class="eyebrow">05 / R&D · DÉMO</span><h2>Ouchen : un agent ne s’accorde pas ses propres permissions</h2>
          <p>Goal conserve le jalon de travail, ARGUS intervient côté bureau et Hands contrôle le périmètre avant exécution. Cette démonstration utilise deux scénarios fictifs : aucune commande n’est envoyée à la Fleet.</p>
          <div class="lab-flows ouchen-demo">
            <details class="glass-card lab-flow"><summary>Autorisé · Lire un résultat de test</summary><p>Le fichier et l’action sont dans le périmètre de la tâche. Le résultat peut être joint au jalon.</p><code>Trace de démo : lecture → autorisée → résultat consigné</code></details>
            <details class="glass-card lab-flow"><summary>Refusé · Modifier une règle hors périmètre</summary><p>La tâche ne permet pas de modifier des règles système. La demande est bloquée avant exécution.</p><code>Trace de démo : modification → refusée → aucun changement</code></details>
          </div>
        </section>
        <section class="case-study-section fleet-archive" aria-labelledby="archive-wsl">
          <span class="eyebrow">ARCHIVE</span><h2 id="archive-wsl">Le homelab Windows / WSL2 d’origine</h2>
          <p>Les ${count} briques qui suivent documentent le point de départ. Elles ne constituent pas un inventaire de la Fleet en production.</p>
        </section>
        <section class="case-study-section" id="architecture">
          <span class="eyebrow">01 / RELATIONS</span><h2>Une architecture par couches</h2>
          <div class="lab-flows">
            <article class="glass-card lab-flow"><h3>Accès public</h3><p class="lab-route">Internet → Cloudflare → tunnel → services publiés</p><p>La publication d’un service est un choix explicite. Elle est séparée de la gestion des applications et de leurs dépendances.</p></article>
            <article class="glass-card lab-flow"><h3>Accès privé</h3><p class="lab-route">Réseau local / WireGuard → DNS → proxy TLS → applications</p><p>Technitium fournit la résolution ; Caddy achemine les requêtes HTTPS. L’authentification dépend ensuite du service et de sa passerelle.</p></article>
            <article class="glass-card lab-flow"><h3>Exécution & données</h3><p class="lab-route">Windows → WSL2 → Docker / systemd → stockage persistant</p><p>CasaOS et Coolify administrent leurs stacks. Le code, les images de build et les données de production sont conservés comme éléments distincts.</p></article>
            <article class="glass-card lab-flow"><h3>Observer & récupérer</h3><p class="lab-route">Sondes + métriques + logs → diagnostic → backup / restauration</p><p>Uptime Kuma, Beszel et Dozzle donnent des vues complémentaires. Duplicati et les dumps de bases protègent les éléments nécessaires à la reconstruction.</p></article>
          </div>
          <p class="lab-note">Schéma logique simplifié : il ne représente pas chaque route réseau. Un hôte principal reste un point de dépendance ; ce lab n’est pas une infrastructure haute disponibilité.</p>
        </section>
        ${labGroups.map((group, index) => `
          <section class="case-study-section lab-category" id="${group.id}" aria-labelledby="title-${group.id}">
            <span class="eyebrow">${String(index + 2).padStart(2, "0")} / ${group.services.length} BRIQUES</span>
            <h2 id="title-${group.id}">${group.title}</h2><p>${group.intro}</p>
            <div class="lab-service-grid">${group.services.map(s => `<article class="glass-card lab-service"><span class="lab-role">${s.role}</span><h3>${s.name}</h3><p>${s.description}</p></article>`).join("")}</div>
          </section>`).join("")}
        <section class="case-study-section" id="recovery">
          <span class="eyebrow">LIFECYCLE / RECOVERY</span><h2>Résilience : préparer la relance</h2>
          <p>Le durcissement vise un cycle complet : démarrer, fonctionner, terminer les écritures, puis redémarrer. Les contrôles et les essais de restauration réduisent les fragilités sans garantir l’absence d’incident.</p>
          <ol class="lab-lifecycle"><li><strong>Preflight</strong><span>Vérifier fichiers, montages et données indispensables. Un secret, une clé ou une base absente ne sont pas recréés silencieusement.</span></li><li><strong>Boot ordonné</strong><span>Attendre Docker, DNS et passerelles avec des délais bornés, puis relancer les services permanents attendus.</span></li><li><strong>Readiness</strong><span>Tester réponses DNS et HTTP, état des services et dépendances. Préserver les lancements différés et à la demande.</span></li><li><strong>Arrêt contrôlé</strong><span>Mettre les tâches au repos, laisser les bases terminer leurs écritures et arrêter les services avant la fermeture de WSL.</span></li></ol>
          <div class="lab-flows"><article class="glass-card lab-flow"><h3>Montages protégés</h3><p>Les sources critiques sont vérifiées comme fichiers ou dossiers selon leur usage. Les configurations durcies refusent un bind absent au lieu de créer un répertoire inattendu.</p></article><article class="glass-card lab-flow"><h3>Trois périmètres de backup</h3><p>Configurations du lab, projets en cours et bibliothèques personnelles ont des tâches distinctes. Les caches, environnements reconstruisibles et modèles IA sont exclus selon le périmètre.</p></article><article class="glass-card lab-flow"><h3>Données cohérentes</h3><p>Dumps SQL, snapshots SQLite cohérents, exports de configuration et guide de restauration accompagnent les archives chiffrées. Des restaurations de fichiers et de bases ont été vérifiées.</p></article><article class="glass-card lab-flow"><h3>Disponibilité ≠ sauvegarde</h3><p>Un service qui répond peut encore avoir des données à protéger. Une copie locale n’atteste pas à elle seule d’une copie cloud terminée : publication et contrôles sont des étapes distinctes.</p></article></div>
        </section>
        <section class="case-study-section" id="security-principles"><h2>Sécurité : des décisions explicites</h2><ul class="case-study-list"><li><strong>Accès limité :</strong> séparer publication publique, accès privé et administration ; conserver l’authentification des passerelles et applications.</li><li><strong>Secrets séparés :</strong> sauvegarder les éléments nécessaires à la récupération dans des archives chiffrées, sans les exposer dans le portfolio.</li><li><strong>Alertes sans suppression :</strong> le watchdog Windows signale les fichiers à examiner ; un moteur indisponible est un état dégradé à diagnostiquer.</li><li><strong>Visibilité mesurée :</strong> l’observation WSL ne couvre pas tout Windows, et un contrôle de santé ne remplace pas une validation fonctionnelle authentifiée.</li></ul></section>
        <section class="case-study-section" id="projects"><span class="eyebrow">CURRENT PROJECTS</span><h2>Ce que le lab permet de construire</h2><div class="lab-flows"><article class="glass-card lab-flow"><h3>JARVIS · sécurité & pilotage</h3><p>Une interface Windows associe surveillance de fichiers, alertes et contrôle du cycle d’arrêt du homelab depuis la zone de notification.</p></article><article class="glass-card lab-flow"><h3>Forum · une seule codebase</h3><p>Le même forum fonctionne via accès classique, Tor et I2P. Ses polices et bibliothèques frontend sont auto-hébergées, y compris le lecteur HLS.</p></article><article class="glass-card lab-flow"><h3>ATSETOP · photo & drone</h3><p>Le portail relie carnet de vol, photogrammétrie, galeries et diffusion vidéo. Chaque outil garde sa fonction et ses dépendances propres.</p></article><article class="glass-card lab-flow"><h3>IA · création & automatisation</h3><p>Agents, workflows visuels, recherche et audio partagent la même infrastructure avec une attention portée au démarrage et à l’usage des ressources.</p></article></div></section>
        <footer class="case-study-footer glass-card"><div><h3>Relier les outils à leurs usages.</h3><p>Infrastructure, automatisation, diagnostic et récupération : les projets du lab alimentent une pratique concrète du support IT.</p></div><div class="case-study-footer__actions"><a class="button button--primary" href="/#contact">Parlons de votre projet</a><a class="button button--ghost" href="/#projects">Retour au portfolio</a></div></footer>
      </article>
    </main>
    <footer><span>© ${new Date().getFullYear()} Matsetop</span><span>Built with Three.js</span></footer>
  `;
}
