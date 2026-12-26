self.addEventListener('push',event=>event.waitUntil(self.registration.showNotification('SR Barbearia',{body:'A agenda mudou. Abra o painel para ver os avisos.',icon:'/icon.png'})))
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow('/admin'))})
