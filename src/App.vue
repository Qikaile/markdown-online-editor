<!-- @format -->

<template>
  <div id="app">
    <router-view></router-view>
  </div>
</template>

<script>
export default {
  name: 'app',

  components: {}
}
</script>

<style lang="less">
@import './assets/styles/element/used.css';
@import './assets/styles/style.less';
@import '~vditor/dist/index.css';
@import './assets/styles/dark-theme.css';

#app {
  font-family: 'Times New Roman', 'Noto Serif SC', serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-align: center;
  color: #2c3e50;
}
</style>
