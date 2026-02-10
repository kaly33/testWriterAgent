@login @authentication
Feature: User Authentication
  As a registered user
  I want to be able to log in to the application
  So that I can access my account and personalized features

  Background:
    Given I am on the login page

  @smoke @positive
  Scenario: Successful login with valid credentials
    When I enter "testuser@example.com" in the email field
    And I enter "ValidPassword123" in the password field
    And I click the "Login" button
    Then I should be redirected to the dashboard
    And I should see "Welcome back" message
    And my profile name should be displayed in the header

  @negative
  Scenario: Login fails with invalid password
    When I enter "testuser@example.com" in the email field
    And I enter "WrongPassword" in the password field
    And I click the "Login" button
    Then I should see an error message "Invalid email or password"
    And I should remain on the login page

  @negative
  Scenario: Login fails with non-existent email
    When I enter "nonexistent@example.com" in the email field
    And I enter "SomePassword123" in the password field
    And I click the "Login" button
    Then I should see an error message "Invalid email or password"

  @validation
  Scenario: Login button is disabled with empty fields
    When I leave the email field empty
    And I leave the password field empty
    Then the "Login" button should be disabled

  @security
  Scenario Outline: Account lockout after multiple failed attempts
    When I enter "<email>" in the email field
    And I enter "<password>" in the password field
    And I click the "Login" button <attempts> times
    Then I should see "Account locked" message
    And I should see "Try again in 15 minutes" message

    Examples:
      | email                  | password      | attempts |
      | testuser@example.com   | wrong1        | 5        |
      | admin@example.com      | wrongadmin    | 5        |

