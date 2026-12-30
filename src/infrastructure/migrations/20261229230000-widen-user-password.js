'use strict';

/** @type {import('sequelize-cli').Migration} */
// Ensancha users.password para almacenar el hash pbkdf2
// (formato pbkdf2:<iteraciones>:<salt>:<hash>, ~113 caracteres).
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('users', 'password', {
      type: Sequelize.STRING(255),
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('users', 'password', {
      type: Sequelize.STRING(45),
      allowNull: false,
    });
  },
};
