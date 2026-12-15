<script setup lang="ts">
// Katalog bo'limi ichki menyusi
const route = useRoute()
const tabs = [
  { to: '/admin/katalog', t: 'Atirlar' },
  { to: '/admin/katalog/naborlar', t: 'Naborlar' },
  { to: '/admin/katalog/aksiyalar', t: 'Aksiyalar' },
  { to: '/admin/katalog/promokodlar', t: 'Promokodlar' }
]
const on = (to: string) => to === '/admin/katalog' ? route.path === to || /^\/admin\/katalog\/\d+/.test(route.path) : route.path.startsWith(to)
</script>

<template>
  <nav class="tabs ct">
    <NuxtLink v-for="x in tabs" :key="x.to" :to="x.to"><button :class="{ on: on(x.to) }" tabindex="-1">{{ x.t }}</button></NuxtLink>
  </nav>
</template>

<style scoped>
.ct a { display: contents; }
</style>
