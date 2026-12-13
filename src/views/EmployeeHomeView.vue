<script setup lang="ts">
import { computed } from "vue";
import { useSignOut } from "@/auth/useSignOut";
import { session } from "@/auth/auth";

const { signOut, signingOut, signOutError } = useSignOut();
const displayName = computed(() => session.value?.username || "there");
const initials = computed(() => session.value?.username?.slice(0, 2).toUpperCase() || "ME");
const today = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
}).format(new Date());
</script>

<template>
  <div class="employee-workspace">
    <header class="topbar">
      <a class="brand" href="#main-content" aria-label="HRM workspace, skip to content"
        ><span class="brand-mark">h.</span> HRM <span class="brand-caption">WORKSPACE</span></a
      >
      <div class="account">
        <span class="account-role">Employee workspace</span
        ><span class="avatar" aria-hidden="true">{{ initials }}</span
        ><button class="sign-out" type="button" :disabled="signingOut" @click="signOut">
          Sign out <span aria-hidden="true">↗</span>
        </button>
      </div>
    </header>

    <main id="main-content" class="main-content" tabindex="-1">
      <p v-if="signOutError" role="alert" style="color: #a33228">{{ signOutError }}</p>
      <div class="page-heading">
        <p class="eyebrow">MY WORKSPACE</p>
        <p class="date">{{ today }}</p>
      </div>
      <section class="welcome" aria-labelledby="welcome-title">
        <div class="welcome-copy">
          <span class="welcome-label"
            ><span aria-hidden="true"></span> YOUR EVERYDAY, CONNECTED</span
          >
          <h1 id="welcome-title">Welcome back, {{ displayName }}.</h1>
          <p>
            A little clarity for your workday.<br />Your people, your schedule, your space to get
            things done.
          </p>
          <a href="#workday" class="welcome-link"
            >Explore your workspace <span aria-hidden="true">↓</span></a
          >
        </div>
        <div class="welcome-art" aria-hidden="true">
          <div class="orbit orbit-one"></div>
          <div class="orbit orbit-two"></div>
          <div class="art-note">
            <span class="note-check">✓</span>
            <div><strong>A fresh start</strong><span>Make today a good day.</span></div>
          </div>
          <span class="art-spark spark-one">✦</span><span class="art-spark spark-two">✦</span>
        </div>
      </section>

      <div id="workday" class="section-heading">
        <div>
          <h2>Your workday at a glance</h2>
          <p>A place for the details that keep you moving.</p>
        </div>
        <span class="section-tag">EMPLOYEE HOME</span>
      </div>
      <div class="dashboard-grid">
        <section class="panel schedule" aria-labelledby="schedule-title">
          <div class="panel-heading">
            <span class="icon-box" aria-hidden="true"
              ><svg viewBox="0 0 24 24">
                <path
                  d="M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
                /></svg
            ></span>
            <div>
              <h3 id="schedule-title">My schedule</h3>
              <p>Your time, thoughtfully organized.</p>
            </div>
          </div>
          <div class="schedule-empty">
            <span class="calendar-illustration" aria-hidden="true"
              ><svg viewBox="0 0 24 24">
                <path
                  d="M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 10h3m-3 4h7"
                /></svg
            ></span>
            <h4>Your schedule belongs here</h4>
            <p>Shift and roster details will appear here when available.</p>
            <span class="status-pill">Awaiting schedule data</span>
          </div>
        </section>
        <div class="side-panels">
          <section class="panel profile" aria-labelledby="profile-title">
            <div class="panel-heading">
              <span class="icon-box" aria-hidden="true"
                ><svg viewBox="0 0 24 24">
                  <path d="M20 21v-2a8 8 0 0 0-16 0v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" /></svg
              ></span>
              <div>
                <h3 id="profile-title">My account</h3>
                <p>A familiar face in your workspace.</p>
              </div>
            </div>
            <div class="profile-summary">
              <span class="profile-avatar" aria-hidden="true">{{ initials }}</span>
              <div>
                <strong>{{ session?.username || "Employee" }}</strong
                ><span>Employee</span>
              </div>
            </div>
            <dl>
              <div>
                <dt>Account ID</dt>
                <dd>{{ session?.userId ?? "—" }}</dd>
              </div>
              <div>
                <dt>Workspace</dt>
                <dd>HRM</dd>
              </div>
            </dl>
          </section>
          <section class="help-card" aria-labelledby="help-title">
            <span class="help-icon" aria-hidden="true">?</span>
            <div>
              <h3 id="help-title">A little help goes a long way.</h3>
              <p>Questions about your schedule or account? Your HR administrator can help.</p>
            </div>
          </section>
        </div>
      </div>
      <footer>
        <span
          >HRM <span class="footer-dot" aria-hidden="true">·</span> People first. Every day.</span
        ><span>Your personal workspace.</span>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.employee-workspace {
  min-height: 100vh;
  background: #f5f7f6;
  color: #20382e;
}
.topbar {
  min-height: 82px;
  background: #fff;
  border-bottom: 1px solid #e3e9e5;
  padding: 18px max(24px, calc((100vw - 1160px) / 2));
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
}
.brand {
  color: #193e31;
  text-decoration: none;
  font-size: 23px;
  font-weight: 750;
  display: flex;
  align-items: center;
  gap: 10px;
}
.brand-mark {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: #174c3d;
  color: #def0ba;
  font-size: 28px;
  line-height: 1;
  padding-bottom: 4px;
}
.brand-caption {
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 2px;
  padding-left: 15px;
  margin-left: 5px;
  border-left: 1px solid #dce4df;
  color: #799084;
}
.account {
  display: flex;
  align-items: center;
  gap: 16px;
}
.account-role {
  color: #7b8981;
  font-size: 12px;
}
.avatar,
.profile-avatar {
  display: grid;
  place-items: center;
  background: #e7efdf;
  color: #4c694c;
  font-size: 12px;
  font-weight: 650;
  border-radius: 50%;
  width: 34px;
  height: 34px;
}
.sign-out {
  padding: 8px 12px;
  border: 1px solid #dde5df;
  border-radius: 7px;
  background: white;
  color: #466354;
  cursor: pointer;
  font-size: 12px;
}
.sign-out:hover {
  background: #f0f5ed;
}
a:focus-visible,
button:focus-visible {
  outline: 3px solid #95b981;
  outline-offset: 4px;
}
.main-content {
  max-width: 1208px;
  padding: 34px 24px 0;
  margin: auto;
}
.main-content:focus {
  outline: none;
}
.page-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}
.eyebrow {
  font-size: 10px;
  letter-spacing: 2px;
  font-weight: 700;
  margin: 0;
  color: #618174;
}
.date {
  font-size: 12px;
  margin: 0;
  color: #809087;
}
.welcome {
  border-radius: 20px;
  background: #153f34;
  color: white;
  display: flex;
  min-height: 280px;
  position: relative;
  overflow: hidden;
}
.welcome-copy {
  padding: 38px 42px;
  width: 70%;
  z-index: 1;
}
.welcome-label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #c7ddac;
  font-size: 9px;
  letter-spacing: 1.7px;
  font-weight: 600;
}
.welcome-label > span {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #d3eab3;
}
h1 {
  font-size: clamp(25px, 3vw, 36px);
  letter-spacing: -1.2px;
  font-weight: 550;
  line-height: 1.2;
  margin: 18px 0 14px;
  overflow-wrap: anywhere;
}
.welcome-copy p {
  font-size: 13px;
  color: #b7cec2;
  line-height: 1.8;
  margin: 0;
}
.welcome-link {
  margin-top: 24px;
  display: inline-flex;
  gap: 18px;
  font-size: 12px;
  color: #e0edcf;
  text-decoration: none;
  padding-bottom: 4px;
  border-bottom: 1px solid #e0edcf50;
}
.welcome-art {
  position: absolute;
  right: 0;
  top: 0;
  width: 33%;
  height: 100%;
  display: grid;
  place-items: center;
}
.orbit {
  border: 1px solid #ffffff12;
  border-radius: 50%;
  position: absolute;
  width: 260px;
  height: 260px;
}
.orbit-two {
  width: 360px;
  height: 360px;
}
.art-note {
  position: relative;
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 22px;
  border: 1px solid #ffffff25;
  border-radius: 14px;
  background: #2a5144;
  transform: rotate(-8deg);
}
.note-check {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  background: #d6eab4;
  color: #28503c;
  border-radius: 50%;
  font-size: 22px;
}
.art-note strong,
.art-note div > span {
  display: block;
  white-space: nowrap;
}
.art-note strong {
  font-size: 14px;
  font-weight: 500;
}
.art-note div > span {
  font-size: 10px;
  color: #b9ccbe;
  margin-top: 4px;
}
.art-spark {
  position: absolute;
  color: #d1e4ae;
  font-size: 23px;
}
.spark-one {
  top: 42px;
  right: 65px;
}
.spark-two {
  bottom: 38px;
  left: 45px;
  font-size: 16px;
}
.section-heading {
  margin: 32px 0 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
h2 {
  font-size: 18px;
  font-weight: 650;
  margin: 0 0 4px;
  letter-spacing: -0.4px;
}
.section-heading p {
  margin: 0;
  color: #849087;
  font-size: 12px;
}
.section-tag {
  font-size: 9px;
  letter-spacing: 1.5px;
  color: #8a988f;
}
.dashboard-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 22px;
}
.panel {
  border: 1px solid #e2e8e3;
  background: white;
  border-radius: 14px;
}
.panel-heading {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 22px 24px;
}
.icon-box {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  background: #f0f5ec;
  color: #58745e;
  border-radius: 10px;
  flex-shrink: 0;
}
svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
h3 {
  font-size: 14px;
  font-weight: 600;
  margin: 0;
}
.panel-heading p {
  color: #89958c;
  font-size: 11px;
  margin: 3px 0 0;
}
.schedule-empty {
  text-align: center;
  padding: 28px 24px 42px;
  border-top: 1px solid #f0f3f0;
}
.calendar-illustration {
  display: inline-grid;
  place-items: center;
  height: 70px;
  width: 70px;
  border-radius: 22px;
  background: #f4f7ef;
  color: #789569;
  transform: rotate(-7deg);
  margin: 12px 0 10px;
}
.calendar-illustration svg {
  width: 32px;
  height: 32px;
}
h4 {
  margin: 12px 0 8px;
  font-size: 15px;
  font-weight: 600;
}
.schedule-empty p {
  font-size: 12px;
  color: #89958c;
  max-width: 260px;
  margin: auto;
}
.status-pill {
  display: inline-block;
  font-size: 10px;
  color: #829078;
  background: #f3f6ef;
  padding: 5px 11px;
  border-radius: 20px;
  margin-top: 20px;
}
.side-panels {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.profile-summary {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 24px 20px;
}
.profile-avatar {
  width: 44px;
  height: 44px;
  font-size: 14px;
}
.profile-summary strong {
  display: block;
  font-size: 14px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.profile-summary div {
  min-width: 0;
}
.profile-summary div > span {
  display: block;
  font-size: 11px;
  color: #88958d;
}
dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin: 0;
  border-top: 1px solid #eef2ee;
  padding: 14px 24px;
  gap: 16px;
}
dt {
  color: #8b988e;
  font-size: 10px;
}
dd {
  margin: 3px 0 0;
  font-size: 12px;
  font-weight: 500;
}
.help-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background: #eaf0e3;
  border: 1px solid #e0e8d8;
  border-radius: 14px;
  padding: 20px 22px;
}
.help-icon {
  flex-shrink: 0;
  border: 1px solid #9bad8b;
  color: #718260;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
}
.help-card h3 {
  font-size: 12px;
}
.help-card p {
  color: #7d8973;
  font-size: 11px;
  line-height: 1.8;
  margin: 6px 0 0;
}
footer {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 26px 0;
  font-size: 10px;
  color: #96a096;
}
.footer-dot {
  margin: 0 8px;
}
@media (max-width: 900px) {
  .welcome-art {
    width: 30%;
    opacity: 0.7;
  }
  .art-note {
    transform: rotate(-8deg) scale(0.8);
  }
  .welcome-copy {
    padding: 32px;
  }
  .dashboard-grid {
    grid-template-columns: 1.2fr 1fr;
    gap: 16px;
  }
}
@media (max-width: 680px) {
  .account-role,
  .brand-caption,
  .section-tag,
  .welcome-art {
    display: none;
  }
  .topbar {
    padding: 16px 20px;
  }
  .account {
    gap: 10px;
  }
  .main-content {
    padding: 24px 20px 0;
  }
  .page-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
  }
  .welcome-copy {
    width: 100%;
    padding: 28px;
  }
  .welcome {
    min-height: auto;
  }
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
  .section-heading {
    margin-top: 26px;
  }
  footer {
    flex-wrap: wrap;
    gap: 6px;
  }
  .schedule-empty {
    padding-bottom: 32px;
  }
}
</style>
